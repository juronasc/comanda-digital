package br.com.unasp.comandadigital.service;

import br.com.unasp.comandadigital.dto.FornecedorDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.exception.ConflitoException;
import br.com.unasp.comandadigital.exception.RecursoNaoEncontradoException;
import br.com.unasp.comandadigital.exception.RegraNegocioException;
import br.com.unasp.comandadigital.model.*;
import br.com.unasp.comandadigital.repository.FornecedorProdutoRepository;
import br.com.unasp.comandadigital.repository.FornecedorRepository;
import br.com.unasp.comandadigital.repository.PrecoHistoricoRepository;
import br.com.unasp.comandadigital.validation.CNPJValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** RF-021, RF-022, RF-023, RN07. */
@Service
@RequiredArgsConstructor
public class FornecedorService {

    private final FornecedorRepository repository;
    private final FornecedorProdutoRepository produtoRepository;
    private final PrecoHistoricoRepository precoHistoricoRepository;
    private final IngredienteService ingredienteService;

    @Transactional(readOnly = true)
    public PageResponse<FornecedorDTO.Response> listar(Status status, String busca, Pageable pageable) {
        String b = EstoqueService.vazioParaNull(busca);
        if (b != null && b.replaceAll("\\D", "").length() >= 4 && b.matches("[\\d./-]+")) {
            b = CNPJValidator.somenteDigitos(b); // busca por CNPJ com máscara
        }
        return PageResponse.de(repository.buscar(status, b, pageable), FornecedorDTO.Response::de);
    }

    @Transactional(readOnly = true)
    public FornecedorDTO.Response buscar(Long id) {
        return FornecedorDTO.Response.de(buscarEntidade(id));
    }

    @Transactional
    public FornecedorDTO.Response criar(FornecedorDTO.Request req) {
        String cnpj = CNPJValidator.somenteDigitos(req.cnpj());
        if (repository.existsByCnpj(cnpj)) {
            throw new ConflitoException("Já existe um fornecedor com este CNPJ");
        }
        Fornecedor f = new Fornecedor();
        preencher(f, req, cnpj);
        return FornecedorDTO.Response.de(repository.save(f));
    }

    @Transactional
    public FornecedorDTO.Response atualizar(Long id, FornecedorDTO.Request req) {
        Fornecedor f = buscarEntidade(id);
        String cnpj = CNPJValidator.somenteDigitos(req.cnpj());
        if (repository.existsByCnpjAndIdNot(cnpj, id)) {
            throw new ConflitoException("Já existe um fornecedor com este CNPJ");
        }
        preencher(f, req, cnpj);
        return FornecedorDTO.Response.de(repository.save(f));
    }

    /** RN06 */
    @Transactional
    public void desativar(Long id) {
        Fornecedor f = buscarEntidade(id);
        f.setStatus(Status.INATIVO);
        repository.save(f);
    }

    // ------------------------------------------------------------------ catálogo (RF-022)

    @Transactional(readOnly = true)
    public PageResponse<FornecedorDTO.ProdutoResponse> listarProdutos(Long fornecedorId, Pageable pageable) {
        buscarEntidade(fornecedorId);
        return PageResponse.de(produtoRepository.findByFornecedorIdAndStatus(fornecedorId, Status.ATIVO, pageable),
                FornecedorDTO.ProdutoResponse::de);
    }

    @Transactional
    public FornecedorDTO.ProdutoResponse adicionarProduto(Long fornecedorId, FornecedorDTO.ProdutoRequest req) {
        Fornecedor f = buscarEntidade(fornecedorId);
        Ingrediente ing = ingredienteService.buscarEntidade(req.ingredienteId());
        FornecedorProduto fp = produtoRepository.findByFornecedorIdAndIngredienteId(fornecedorId, ing.getId())
                .orElse(null);
        if (fp != null && fp.getStatus() == Status.ATIVO) {
            throw new ConflitoException(ing.getNome() + " já está no catálogo deste fornecedor. Edite o preço.");
        }
        if (fp == null) {
            fp = new FornecedorProduto();
            fp.setFornecedor(f);
            fp.setIngrediente(ing);
        }
        fp.setStatus(Status.ATIVO);
        fp.setUnidadeVenda(req.unidadeVenda());
        fp.setPreco(req.preco());
        produtoRepository.save(fp);
        registrarHistorico(f, ing, req.preco(), "CATALOGO");
        return FornecedorDTO.ProdutoResponse.de(fp);
    }

    @Transactional
    public FornecedorDTO.ProdutoResponse atualizarProduto(Long fornecedorId, Long produtoId, FornecedorDTO.ProdutoRequest req) {
        FornecedorProduto fp = buscarProduto(fornecedorId, produtoId);
        boolean mudouPreco = fp.getPreco().compareTo(req.preco()) != 0;
        fp.setPreco(req.preco());
        fp.setUnidadeVenda(req.unidadeVenda());
        produtoRepository.save(fp);
        if (mudouPreco) registrarHistorico(fp.getFornecedor(), fp.getIngrediente(), req.preco(), "CATALOGO");
        return FornecedorDTO.ProdutoResponse.de(fp);
    }

    @Transactional
    public void removerProduto(Long fornecedorId, Long produtoId) {
        FornecedorProduto fp = buscarProduto(fornecedorId, produtoId);
        fp.setStatus(Status.INATIVO);
        produtoRepository.save(fp);
    }

    // ------------------------------------------------------------------ cotação (RF-023)

    @Transactional(readOnly = true)
    public PageResponse<FornecedorDTO.CotacaoResponse> cotacao(Long ingredienteId, Pageable pageable) {
        ingredienteService.buscarEntidade(ingredienteId);
        Page<FornecedorProduto> pagina = produtoRepository.cotacao(ingredienteId, pageable);
        BigDecimal menor = produtoRepository.cotacao(ingredienteId, PageRequest.of(0, 1)).stream()
                .findFirst().map(FornecedorProduto::getPreco).orElse(null);
        return PageResponse.de(pagina, fp -> {
            BigDecimal diff = menor == null || menor.signum() == 0 ? BigDecimal.ZERO
                    : fp.getPreco().subtract(menor).multiply(new BigDecimal("100")).divide(menor, 1, RoundingMode.HALF_UP);
            Fornecedor f = fp.getFornecedor();
            return new FornecedorDTO.CotacaoResponse(f.getId(), f.getRazaoSocial(), f.getCnpj(), f.getTelefone(),
                    f.getEmail(), fp.getPreco(), fp.getUnidadeVenda(), fp.getPreco().compareTo(menor) == 0, diff);
        });
    }

    // ------------------------------------------------------------------ apoio

    public void registrarHistorico(Fornecedor f, Ingrediente ing, BigDecimal preco, String origem) {
        PrecoHistorico h = new PrecoHistorico();
        h.setFornecedor(f);
        h.setIngrediente(ing);
        h.setPreco(preco);
        h.setOrigem(origem);
        precoHistoricoRepository.save(h);
    }

    public Fornecedor buscarEntidade(Long id) {
        return repository.findById(id).orElseThrow(() -> new RecursoNaoEncontradoException("Fornecedor não encontrado"));
    }

    private FornecedorProduto buscarProduto(Long fornecedorId, Long produtoId) {
        FornecedorProduto fp = produtoRepository.findById(produtoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Produto do catálogo não encontrado"));
        if (!fp.getFornecedor().getId().equals(fornecedorId)) {
            throw new RegraNegocioException("Este produto não pertence ao fornecedor informado");
        }
        return fp;
    }

    private void preencher(Fornecedor f, FornecedorDTO.Request req, String cnpj) {
        f.setRazaoSocial(req.razaoSocial().trim());
        f.setCnpj(cnpj);
        f.setTelefone(req.telefone());
        f.setEmail(req.email());
        f.setCategorias(req.categorias());
        f.setStatus(req.status() != null ? req.status() : Status.ATIVO);
    }
}
