package com.bizmitra.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI bizMitraOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("BIZ MITRA API")
                        .version("0.1.0")
                        .description("Founder mentor, business plans, tasks, supplier prices, "
                                + "loan/scheme directory and legal checklist. "
                                + "Authenticate with the Supabase access token (Bearer)."))
                .components(new Components().addSecuritySchemes("bearerAuth",
                        new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")));
    }
}
