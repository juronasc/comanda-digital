package br.com.unasp.comandadigital.dto;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.function.Function;

/** Envelope padrão de listagens paginadas (RNF08). */
public record PageResponse<T>(
        List<T> content,
        int page,
        int size,
        long totalElements,
        int totalPages
) {
    public static <T> PageResponse<T> de(Page<T> page) {
        return new PageResponse<>(page.getContent(), page.getNumber(), page.getSize(),
                page.getTotalElements(), page.getTotalPages());
    }

    public static <E, T> PageResponse<T> de(Page<E> page, Function<E, T> mapper) {
        return de(page.map(mapper));
    }
}
