
package com.expensetracker.backend;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;

@RestController
@RequestMapping("/api")
public class HealthController {
    private final JdbcTemplate database;

    public HealthController(JdbcTemplate database) {
        this.database = database;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        database.queryForObject("SELECT 1", Integer.class);
        return Map.of(
            "status", "UP",
            "message", "Expense Tracker backend is running"
        );
    }
}
