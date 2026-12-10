package br.com.unasp.comandadigital.controller;

import br.com.unasp.comandadigital.dto.FichaTecnicaDTO;
import br.com.unasp.comandadigital.dto.PageResponse;
import br.com.unasp.comandadigital.dto.PratoDTO;
import br.com.unasp.comandadigital.model.StatusPrato;
import br.com.unasp.comandadigital.service.FichaTecnicaService;
import br.com.unasp.comandadigital.service.PratoService;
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

@Tag(name = "Pratos e ficha técnica")
@RestController
@RequestMapping("/api/admin/pratos")
@PreAuthorize("hasAnyRole('ADMIN','GERENTE')")
@RequiredArgsConstructor
public class PratoController {

    private final PratoService service;
    private final FichaTecnicaService fichaService;

    @Operation(summary = "Listar pratos (com custo e food cost)")
    @GetMapping
    public PageResponse<PratoDTO.Response> listar(@RequestParam(required = false) Long categoriaId,
                                                  @RequestParam(required = false) StatusPrato status,
                                                  @RequestParam(required = false) String busca,
            @ParameterObject @PageableDefault(size = 20, sort = "nome") Pageable pageable) {
        return service.listar(categoriaId, status, busca, pageable);
    }

    @GetMapping("/{id}")
    public PratoDTO.Response buscar(@PathVariable Long id) {
        return service.buscar(id);
    }

    @Operation(summary = "Criar prato (nasce INATIVO até ter ficha técnica - RN01)")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PratoDTO.Response criar(@Valid @RequestBody PratoDTO.Request req) {
        return service.criar(req);
    }

    @PutMapping("/{id}")
    public PratoDTO.Response atualizar(@PathVariable Long id, @Valid @RequestBody PratoDTO.Request req) {
        return service.atualizar(id, req);
    }

    @Operation(summary = "Alterar só o status (ATIVO / PAUSADO / INATIVO)")
    @PatchMapping("/{id}/status")
    public PratoDTO.Response alterarStatus(@PathVariable Long id, @RequestParam StatusPrato status) {
        return service.alterarStatus(id, status);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desativar(@PathVariable Long id) {
        service.desativar(id);
    }

    @Operation(summary = "Custo calculado + food cost")
    @GetMapping("/{id}/custo")
    public PratoDTO.CustoResponse custo(@PathVariable Long id) {
        return fichaService.custo(id);
    }

    @Operation(summary = "Ficha técnica do prato")
    @GetMapping("/{id}/ficha")
    public FichaTecnicaDTO.Response ficha(@PathVariable Long id) {
        return fichaService.buscar(id);
    }

    @Operation(summary = "Criar ficha técnica")
    @PostMapping("/{id}/ficha")
    @ResponseStatus(HttpStatus.CREATED)
    public FichaTecnicaDTO.Response criarFicha(@PathVariable Long id, @Valid @RequestBody FichaTecnicaDTO.Request req) {
        return fichaService.salvar(id, req);
    }

    @Operation(summary = "Atualizar ficha técnica")
    @PutMapping("/{id}/ficha")
    public FichaTecnicaDTO.Response atualizarFicha(@PathVariable Long id, @Valid @RequestBody FichaTecnicaDTO.Request req) {
        return fichaService.salvar(id, req);
    }

    @Operation(summary = "Simular custo sem salvar (usado na tela para custo em tempo real)")
    @PostMapping("/{id}/ficha/simular")
    public FichaTecnicaDTO.Response simular(@PathVariable Long id, @Valid @RequestBody FichaTecnicaDTO.Request req) {
        return fichaService.simular(id, req);
    }
}
