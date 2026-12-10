package br.com.unasp.comandadigital.service;

import br.com.unasp.comandadigital.dto.CompraDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.exception.RecursoNaoEncontradoException;
import br.com.unasp.comandadigital.exception.RegraNegocioException;
import br.com.unasp.comandadigital.model.*;
import br.com.unasp.comandadigital.repository.FornecedorProdutoRepository;
import br.com.unasp.comandadigital.repository.IngredienteRepository;
import br.com.unasp.comandadigital.repository.PedidoCompraRepository;
import br.com.unasp.comandadigital.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Pedidos de compra (RF-024, RF-025, RN05).
 * Fluxo: RASCUNHO > ENVIADO > RECEBIDO (ou CANCELADO antes de receber).
 */
@Service
@RequiredArgsConstructor
public class CompraService {

    private final PedidoCompraRepository repository;
    private final FornecedorService fornecedorService;
    private final FornecedorProdutoRepository fornecedorProdutoRepository;
    private final IngredienteRepository ingredienteRepository;
    private final UsuarioRepository usuarioRepository;
    private final EstoqueService estoqueService;

    @Transactional(readOnly = true)
    public PageResponse<CompraDTO.Response> listar(StatusCompra status, Long fornecedorId, Pageable pageable) {
        return PageResponse.de(repository.buscar(status, fornecedorId, pageable), CompraDTO.Response::de);
    }

    @Transactional(readOnly = true)
    public CompraDTO.Response buscar(Long id) {
        return CompraDTO.Response.de(buscarEntidade(id));
    }

    @Transactional
    public CompraDTO.Response criar(CompraDTO.Request req, Long usuarioId) {
        PedidoCompra c = new PedidoCompra();
        c.setUsuario(usuarioRepository.getReferenceById(usuarioId));
        c.setStatus(StatusCompra.RASCUNHO);
        preencher(c, req);
        return CompraDTO.Response.de(repository.save(c));
    }

    @Transactional
    public CompraDTO.Response atualizar(Long id, CompraDTO.Request req) {
        PedidoCompra c = buscarEntidade(id);
        if (c.getStatus() != StatusCompra.RASCUNHO) {
            throw new RegraNegocioException("Só é possível editar pedidos de compra em RASCUNHO");
        }
        preencher(c, req);
        return CompraDTO.Response.de(repository.save(c));
    }

    @Transactional
    public CompraDTO.Response enviar(Long id) {
        PedidoCompra c = buscarEntidade(id);
        if (c.getStatus() != StatusCompra.RASCUNHO) {
            throw new RegraNegocioException("Só pedidos em RASCUNHO podem ser enviados");
        }
        c.setStatus(StatusCompra.ENVIADO);
        return CompraDTO.Response.de(repository.save(c));
    }

    /**
     * RF-025 + RN05: ao receber a mercadoria, cria a ENTRADA no estoque e
     * atualiza o custo unitário do ingrediente para o preço pago. Como o custo dos pratos
     * é calculado na hora a partir do custo do ingrediente, o food cost de todos os pratos
     * que usam esse ingrediente já reflete o novo preço (fluxo 8.3, passo 5).
     */
    @Transactional
    public CompraDTO.Response receber(Long id, CompraDTO.RecebimentoRequest req, Long usuarioId) {
        PedidoCompra c = buscarEntidade(id);
        if (c.getStatus() != StatusCompra.ENVIADO) {
            throw new RegraNegocioException("Só pedidos ENVIADOS podem ser recebidos (status atual: " + c.getStatus() + ")");
        }
        Map<Long, CompraDTO.RecebimentoItem> detalhes = req == null || req.itens() == null ? Map.of()
                : req.itens().stream().collect(Collectors.toMap(CompraDTO.RecebimentoItem::itemId, Function.identity(), (a, b) -> b));

        String loteDefault = "COMPRA-" + c.getId();
        for (PedidoCompraItem item : c.getItens()) {
            CompraDTO.RecebimentoItem d = detalhes.get(item.getId());
            String lote = d != null && d.lote() != null && !d.lote().isBlank() ? d.lote() : loteDefault;
            estoqueService.entradaCompra(item, lote, d != null ? d.validade() : null, usuarioId);

            Ingrediente ing = item.getIngrediente();
            ing.setCustoUnitario(item.getPrecoUnitario()); // RN05
            ingredienteRepository.save(ing);
            fornecedorService.registrarHistorico(c.getFornecedor(), ing, item.getPrecoUnitario(), "COMPRA");
        }
        c.setStatus(StatusCompra.RECEBIDO);
        return CompraDTO.Response.de(repository.save(c));
    }

    /** Cancelamento = exclusão lógica (RN06). Não dá para cancelar o que já foi recebido. */
    @Transactional
    public CompraDTO.Response cancelar(Long id) {
        PedidoCompra c = buscarEntidade(id);
        if (c.getStatus() == StatusCompra.RECEBIDO) {
            throw new RegraNegocioException("Compra já recebida não pode ser cancelada");
        }
        c.setStatus(StatusCompra.CANCELADO);
        return CompraDTO.Response.de(repository.save(c));
    }

    private void preencher(PedidoCompra c, CompraDTO.Request req) {
        Fornecedor f = fornecedorService.buscarEntidade(req.fornecedorId());
        if (f.getStatus() != Status.ATIVO) {
            throw new RegraNegocioException("O fornecedor " + f.getRazaoSocial() + " está inativo");
        }
        c.setFornecedor(f);
        c.setObservacoes(req.observacoes());
        c.getItens().clear();

        BigDecimal total = BigDecimal.ZERO;
        for (CompraDTO.ItemRequest ir : req.itens()) {
            Ingrediente ing = ingredienteRepository.findById(ir.ingredienteId())
                    .orElseThrow(() -> new RecursoNaoEncontradoException("Ingrediente não encontrado: " + ir.ingredienteId()));
            BigDecimal preco = ir.precoUnitario();
            if (preco == null) {
                preco = fornecedorProdutoRepository.findByFornecedorIdAndIngredienteId(f.getId(), ing.getId())
                        .filter(fp -> fp.getStatus() == Status.ATIVO)
                        .map(FornecedorProduto::getPreco)
                        .orElseThrow(() -> new RegraNegocioException(ing.getNome()
                                + " não está no catálogo de " + f.getRazaoSocial() + ". Informe o preço unitário."));
            }
            PedidoCompraItem item = new PedidoCompraItem();
            item.setPedidoCompra(c);
            item.setIngrediente(ing);
            item.setQuantidade(ir.quantidade());
            item.setPrecoUnitario(preco);
            item.setSubtotal(ir.quantidade().multiply(preco).setScale(2, RoundingMode.HALF_UP));
            c.getItens().add(item);
            total = total.add(item.getSubtotal());
        }
        c.setValorTotal(total);
    }

    private PedidoCompra buscarEntidade(Long id) {
        return repository.findById(id).orElseThrow(() -> new RecursoNaoEncontradoException("Pedido de compra não encontrado"));
    }
}
