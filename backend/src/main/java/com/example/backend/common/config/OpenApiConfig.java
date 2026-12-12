package com.example.backend.common.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/**
 * OpenAPI specification configuration per SRS v1.2 (IF-05, NFR-M01.1).
 */
@Configuration
@Profile("!health")
public class OpenApiConfig {

    @Bean
    OpenAPI restaurantBookingOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Restaurant Booking & Pre-Order API")
                        .version("1.2.0")
                        .description("API hệ thống đặt bàn và đặt trước món cho nhà hàng theo SRS-RBS-v1.2"))
                .components(new Components().addSecuritySchemes("bearerAuth",
                        new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")));
    }
}
