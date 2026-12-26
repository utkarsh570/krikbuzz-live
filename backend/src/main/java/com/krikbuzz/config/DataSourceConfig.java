package com.krikbuzz.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.jdbc.DataSourceBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

import javax.sql.DataSource;

@Configuration
public class DataSourceConfig {
    private static final String LOCAL_H2_URL = "jdbc:h2:mem:krikbuzz;DB_CLOSE_DELAY=-1";

    @Bean
    @Primary
    public DataSource dataSource(
            @Value("${spring.datasource.url:}") String configuredUrl,
            @Value("${spring.datasource.username:sa}") String username,
            @Value("${spring.datasource.password:}") String password) {
        String url = configuredUrl == null || configuredUrl.isBlank()
                ? LOCAL_H2_URL
                : configuredUrl.trim();
        return DataSourceBuilder.create()
                .url(url)
                .username(username)
                .password(password)
                .build();
    }
}
