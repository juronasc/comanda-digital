package br.com.unasp.comandadigital;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.util.TimeZone;

@SpringBootApplication
public class ComandaDigitalApplication {

    public static void main(String[] args) {
        // Garante que "hoje" no dashboard seja o dia de São Paulo, mesmo se o servidor estiver em UTC
        TimeZone.setDefault(TimeZone.getTimeZone("America/Sao_Paulo"));
        SpringApplication.run(ComandaDigitalApplication.class, args);
    }
}
