package br.com.unasp.comandadigital.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

/**
 * Implementação do algoritmo de validação de CNPJ.
 * Os dois últimos dígitos são verificadores, calculados com pesos 5..2,9..2 e 6..2,9..2 (módulo 11).
 */
public class CNPJValidator implements ConstraintValidator<CNPJ, String> {

    private static final int[] PESOS_1 = {5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2};
    private static final int[] PESOS_2 = {6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2};

    @Override
    public boolean isValid(String valor, ConstraintValidatorContext ctx) {
        if (valor == null || valor.isBlank()) return true; // @NotBlank cuida do obrigatório
        return valido(valor);
    }

    public static boolean valido(String valor) {
        String cnpj = somenteDigitos(valor);
        if (cnpj.length() != 14) return false;
        if (cnpj.chars().distinct().count() == 1) return false; // 00000000000000, 11111111111111...

        int d1 = digito(cnpj, PESOS_1);
        int d2 = digito(cnpj, PESOS_2);
        return d1 == cnpj.charAt(12) - '0' && d2 == cnpj.charAt(13) - '0';
    }

    private static int digito(String cnpj, int[] pesos) {
        int soma = 0;
        for (int i = 0; i < pesos.length; i++) {
            soma += (cnpj.charAt(i) - '0') * pesos[i];
        }
        int resto = soma % 11;
        return resto < 2 ? 0 : 11 - resto;
    }

    public static String somenteDigitos(String valor) {
        return valor == null ? "" : valor.replaceAll("\\D", "");
    }
}
