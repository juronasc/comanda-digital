package br.com.unasp.comandadigital.controller;

import br.com.unasp.comandadigital.dto.FornecedorDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.service.FornecedorService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Fornecedores e cotação")
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAnyRole('ADMIN','GERENTE')")
@RequiredArgsConstructor
public class FornecedorController {

    private final FornecedorService service;

    @GetMapping("/fornecedores")
    public PageResponse<FornecedorDTO.Response> listar(@RequestParam(required = false) Status status,
                                                       @RequestParam(required = false) String busca,
            @ParameterObject @PageableDefault(size = 20, sort = "razaoSocial") Pageable pageable) {
        return service.listar(status, busca, pageable);
    }

    @GetMapping("/fornecedores/{id}")
    public FornecedorDTO.Response buscar(@PathVariable Long id) {
        return service.buscar(id);
    }

    @PostMapping("/fornecedores")
    @ResponseStatus(HttpStatus.CREATED)
    public FornecedorDTO.Response criar(@Valid @RequestBody FornecedorDTO.Request req) {
        return service.criar(req);
    }

    @PutMapping("/fornecedores/{id}")
    public FornecedorDTO.Response atualizar(@PathVariable Long id, @Valid @RequestBody FornecedorDTO.Request req) {
        return service.atualizar(id, req);
    }

    @DeleteMapping("/fornecedores/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desativar(@PathVariable Long id) {
        service.desativar(id);
    }

    // ---------- catálogo (RF-022)

    @Operation(summary = "Catálogo do fornecedor")
    @GetMapping("/fornecedores/{id}/produtos")
    public PageResponse<FornecedorDTO.ProdutoResponse> produtos(@PathVariable Long id,
            @ParameterObject @PageableDefault(size = 50, sort = "ingrediente.nome") Pageable pageable) {
        return service.listarProdutos(id, pageable);
    }

    @PostMapping("/fornecedores/{id}/produtos")
    @ResponseStatus(HttpStatus.CREATED)
    public FornecedorDTO.ProdutoResponse adicionarProduto(@PathVariable Long id,
                                                          @Valid @RequestBody FornecedorDTO.ProdutoRequest req) {
        return service.adicionarProduto(id, req);
    }

    @PutMapping("/fornecedores/{id}/produtos/{produtoId}")
    public FornecedorDTO.ProdutoResponse atualizarProduto(@PathVariable Long id, @PathVariable Long produtoId,
                                                          @Valid @RequestBody FornecedorDTO.ProdutoRequest req) {
        return service.atualizarProduto(id, produtoId, req);
    }

    @DeleteMapping("/fornecedores/{id}/produtos/{produtoId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removerProduto(@PathVariable Long id, @PathVariable Long produtoId) {
        service.removerProduto(id, produtoId);
    }

    // ---------- cotação (RF-023)

    @Operation(summary = "Cotação comparativa: fornecedores do ingrediente, do mais barato ao mais caro")
    @GetMapping("/cotacao/{ingredienteId}")
    public PageResponse<FornecedorDTO.CotacaoResponse> cotacao(@PathVariable Long ingredienteId,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable) {
        return service.cotacao(ingredienteId, pageable);
    }
}
