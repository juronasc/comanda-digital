package br.com.unasp.comandadigital.service;

import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.dto.PedidoDTO;
import br.com.unasp.comandadigital.exception.RecursoNaoEncontradoException;
import br.com.unasp.comandadigital.exception.RegraNegocioException;
import br.com.unasp.comandadigital.model.*;
import br.com.unasp.comandadigital.repository.PedidoRepository;
import br.com.unasp.comandadigital.repository.PratoRepository;
import br.com.unasp.comandadigital.repository.UsuarioRepository;
import br.com.unasp.comandadigital.security.UsuarioPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

/**
 * Pedidos do cliente e da cozinha (RF-006 a RF-008, RF-015 a RF-020, RN03, RN04).
 */
@Service
@RequiredArgsConstructor
public class PedidoService {

    /** COZINHEIRO só move o pedido dentro da cozinha (CONFIRMADO > EM_PREPARO > PRONTO). */
    private static final Set<StatusPedido> STATUS_DO_COZINHEIRO = EnumSet.of(StatusPedido.EM_PREPARO, StatusPedido.PRONTO);
    private static final List<StatusPedido> EM_ANDAMENTO = List.of(StatusPedido.RECEBIDO, StatusPedido.CONFIRMADO,
            StatusPedido.EM_PREPARO, StatusPedido.PRONTO, StatusPedido.SAIU_ENTREGA);

    private final PedidoRepository repository;
    private final PratoRepository pratoRepository;
    private final UsuarioRepository usuarioRepository;
    private final EstoqueService estoqueService;

    @Value("${app.pedido.taxa-entrega}")
    private BigDecimal taxaEntrega;

    // ================================================================== CLIENTE

    /**
     * RF-006: transforma o carrinho em pedido com status RECEBIDO.
     * RN03: antes de criar, confere se há estoque para todos os pratos (senão 422).
     * A baixa de estoque só acontece quando a cozinha CONFIRMA (RF-017).
     */
    @Transactional
    public PedidoDTO.Response criar(PedidoDTO.CriarRequest req, Long clienteId) {
        Usuario cliente = usuarioRepository.findById(clienteId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Cliente não encontrado"));

        Pedido pedido = new Pedido();
        pedido.setCliente(cliente);
        pedido.setStatus(StatusPedido.RECEBIDO);
        pedido.setCanal("SITE");
        pedido.setObservacoes(req.observacoes());

        String endereco = req.enderecoEntrega() != null && !req.enderecoEntrega().isBlank()
                ? req.enderecoEntrega() : cliente.getEndereco();
        if (endereco == null || endereco.isBlank()) {
            throw new RegraNegocioException("Informe o endereço de entrega");
        }
        pedido.setEnderecoEntrega(endereco);

        // Pagamento simulado: "pagar agora" marca como pago; dinheiro sempre é na entrega
        pedido.setFormaPagamento(req.formaPagamento());
        pedido.setStatusPagamento(req.pagarAgora() && req.formaPagamento() != FormaPagamento.DINHEIRO
                ? StatusPagamento.PAGO : StatusPagamento.PAGAR_NA_ENTREGA);

        Map<Prato, Integer> pratos = new LinkedHashMap<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        for (PedidoDTO.ItemRequest ir : req.itens()) {
            Prato prato = pratoRepository.buscarAtivoNoCardapio(ir.pratoId())
                    .orElseThrow(() -> new RegraNegocioException("O prato " + ir.pratoId() + " não está disponível no cardápio"));
            PedidoItem item = new PedidoItem();
            item.setPedido(pedido);
            item.setPrato(prato);
            item.setQuantidade(ir.quantidade());
            item.setPrecoUnitario(prato.getPrecoVenda()); // preço do momento da compra
            item.setObservacoes(ir.observacoes());
            pedido.getItens().add(item);
            pratos.merge(prato, ir.quantidade(), Integer::sum);
            subtotal = subtotal.add(prato.getPrecoVenda().multiply(BigDecimal.valueOf(ir.quantidade())));
        }

        estoqueService.verificarDisponibilidade(estoqueService.necessidade(pratos)); // RN03

        pedido.setTaxaEntrega(taxaEntrega);
        pedido.setValorTotal(subtotal.add(taxaEntrega));
        registrarHistorico(pedido, StatusPedido.RECEBIDO, cliente);
        return PedidoDTO.Response.de(repository.save(pedido));
    }

    /** RF-008: histórico do cliente logado. */
    @Transactional(readOnly = true)
    public PageResponse<PedidoDTO.Response> meusPedidos(Long clienteId, Pageable pageable) {
        return PageResponse.de(repository.findByClienteId(clienteId, pageable), PedidoDTO.Response::de);
    }

    @Transactional(readOnly = true)
    public PedidoDTO.Response detalheDoCliente(Long id, Long clienteId) {
        return PedidoDTO.Response.de(buscarDoCliente(id, clienteId));
    }

    /** RF-007 */
    @Transactional(readOnly = true)
    public PedidoDTO.StatusResponse statusDoCliente(Long id, Long clienteId) {
        Pedido p = buscarDoCliente(id, clienteId);
        PedidoDTO.Response r = PedidoDTO.Response.de(p);
        return new PedidoDTO.StatusResponse(p.getId(), p.getStatus(), p.getUpdatedAt(), r.historico());
    }

    /** RN04: o cliente pode cancelar o próprio pedido enquanto não entrou em preparo. */
    @Transactional
    public PedidoDTO.Response cancelarPeloCliente(Long id, String motivo, Long clienteId) {
        Pedido p = buscarDoCliente(id, clienteId);
        if (p.getStatus().jaEmPreparo()) {
            throw new RegraNegocioException("Seu pedido já está em preparo e não pode mais ser cancelado pelo app. "
                    + "Entre em contato com o restaurante.");
        }
        return cancelar(p, motivo, clienteId);
    }

    // ================================================================== PAINEL (cozinha/gerência)

    /** RF-019: lista paginada com filtros. Sem filtro de status = todos. */
    @Transactional(readOnly = true)
    public PageResponse<PedidoDTO.Response> listar(List<StatusPedido> status, LocalDate dataInicio, LocalDate dataFim,
                                                   String canal, Pageable pageable) {
        List<StatusPedido> filtro = status == null || status.isEmpty() ? List.of(StatusPedido.values()) : status;
        return PageResponse.de(repository.buscar(filtro,
                dataInicio != null ? dataInicio.atStartOfDay() : null,
                dataFim != null ? dataFim.plusDays(1).atStartOfDay() : null,
                EstoqueService.vazioParaNull(canal), pageable), PedidoDTO.Response::de);
    }

    /** RF-020 */
    @Transactional(readOnly = true)
    public PedidoDTO.Response detalhe(Long id) {
        return PedidoDTO.Response.de(buscarEntidade(id));
    }

    /**
     * RF-016: avança o pedido para o próximo status do ciclo.
     * RF-017: ao virar CONFIRMADO, dá baixa no estoque. Tudo no mesmo @Transactional:
     * se faltar ingrediente, a exceção desfaz a mudança de status e nenhuma baixa é gravada.
     */
    @Transactional
    public PedidoDTO.Response alterarStatus(Long id, StatusPedido novo, UsuarioPrincipal usuario) {
        Pedido p = buscarEntidade(id);
        if (novo == StatusPedido.CANCELADO) {
            throw new RegraNegocioException("Para cancelar use PATCH /api/admin/pedidos/{id}/cancelar informando o motivo");
        }
        StatusPedido esperado = p.getStatus().proximo();
        if (esperado == null) {
            throw new RegraNegocioException("O pedido está " + p.getStatus() + " e não pode mais mudar de status");
        }
        if (novo != esperado) {
            throw new RegraNegocioException("Transição inválida: " + p.getStatus() + " > " + novo
                    + ". O próximo status permitido é " + esperado);
        }
        if (usuario.perfil() == Perfil.COZINHEIRO && !STATUS_DO_COZINHEIRO.contains(novo)) {
            throw new AccessDeniedException("O cozinheiro só pode mover o pedido para EM_PREPARO ou PRONTO");
        }

        if (novo == StatusPedido.CONFIRMADO && !p.isEstoqueBaixado()) {
            estoqueService.baixarPorPedido(p, usuario.id()); // RF-017
            p.setEstoqueBaixado(true);
        }
        if (novo == StatusPedido.FINALIZADO && p.getStatusPagamento() == StatusPagamento.PAGAR_NA_ENTREGA) {
            p.setStatusPagamento(StatusPagamento.PAGO); // entregador recebeu na entrega
        }
        p.setStatus(novo);
        registrarHistorico(p, novo, usuarioRepository.getReferenceById(usuario.id()));
        return PedidoDTO.Response.de(repository.saveAndFlush(p)); // flush: preenche data do histórico
    }

    /**
     * RF-018 + RN04: cancelamento com motivo e estorno do estoque.
     * Antes de EM_PREPARO qualquer perfil do painel cancela; depois, só GERENTE ou ADMIN.
     */
    @Transactional
    public PedidoDTO.Response cancelarPeloPainel(Long id, String motivo, UsuarioPrincipal usuario) {
        Pedido p = buscarEntidade(id);
        if (p.getStatus().jaEmPreparo() && !usuario.isGerenteOuAdmin()) {
            throw new AccessDeniedException("Depois que o pedido entra em preparo, só GERENTE ou ADMIN pode cancelar (RN04)");
        }
        return cancelar(p, motivo, usuario.id());
    }

    private PedidoDTO.Response cancelar(Pedido p, String motivo, Long usuarioId) {
        if (p.getStatus() == StatusPedido.CANCELADO) {
            throw new RegraNegocioException("Este pedido já foi cancelado");
        }
        if (p.getStatus() == StatusPedido.FINALIZADO) {
            throw new RegraNegocioException("Pedido finalizado não pode ser cancelado");
        }
        if (p.isEstoqueBaixado()) {
            estoqueService.estornarPedido(p, usuarioId); // movimentação ESTORNO
            p.setEstoqueBaixado(false);
        }
        p.setStatus(StatusPedido.CANCELADO);
        p.setMotivoCancelamento(motivo.trim());
        registrarHistorico(p, StatusPedido.CANCELADO, usuarioRepository.getReferenceById(usuarioId));
        return PedidoDTO.Response.de(repository.saveAndFlush(p)); // flush: preenche data do histórico
    }

    public long contarEmAndamento() {
        return repository.countByStatusIn(EM_ANDAMENTO);
    }

    // ================================================================== apoio

    private void registrarHistorico(Pedido p, StatusPedido status, Usuario usuario) {
        PedidoHistorico h = new PedidoHistorico();
        h.setPedido(p);
        h.setStatus(status);
        h.setUsuario(usuario);
        p.getHistorico().add(h);
    }

    private Pedido buscarEntidade(Long id) {
        return repository.findById(id).orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));
    }

    private Pedido buscarDoCliente(Long id, Long clienteId) {
        return repository.findByIdAndClienteId(id, clienteId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));
    }
}
