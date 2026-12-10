package br.com.unasp.comandadigital.controller;

import br.com.unasp.comandadigital.dto.CategoriaDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.dto.PratoDTO;
import br.com.unasp.comandadigital.model.Status;
import br.com.unasp.comandadigital.service.CategoriaService;
import br.com.unasp.comandadigital.service.PratoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.*;

/** Rotas públicas (sem login) - RF-001, RF-002. */
@Tag(name = "Cardápio público")
@RestController
@RequestMapping("/api/cardapio")
@RequiredArgsConstructor
public class CardapioController {

    private final PratoService pratoService;
    private final CategoriaService categoriaService;

    @Operation(summary = "Pratos ativos, com filtro opcional por categoria")
    @GetMapping
    public PageResponse<PratoDTO.CardapioResponse> listar(
            @RequestParam(required = false) Long categoriaId,
            @ParameterObject @PageableDefault(size = 50, sort = {"categoria.ordem", "nome"}) Pageable pageable) {
        return pratoService.cardapio(categoriaId, pageable);
    }

    @Operation(summary = "Detalhe de um prato do cardápio")
    @GetMapping("/{id}")
    public PratoDTO.CardapioResponse detalhe(@PathVariable Long id) {
        return pratoService.detalheCardapio(id);
    }

    @Operation(summary = "Categorias ativas (para o filtro do cardápio)")
    @GetMapping("/categorias")
    public PageResponse<CategoriaDTO.Response> categorias(
            @ParameterObject @PageableDefault(size = 50, sort = "ordem", direction = Sort.Direction.ASC) Pageable pageable) {
        return categoriaService.listar(Status.ATIVO, pageable);
    }
}
