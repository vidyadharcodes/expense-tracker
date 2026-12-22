
package com.expensetracker.backend;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Value;

@RestController
@RequestMapping("/api")
public class HealthController {
    private final JdbcTemplate database;

    private final String commit;

    public HealthController(JdbcTemplate database, @Value("${RENDER_GIT_COMMIT:local}") String commit) {
        this.database = database;
        this.commit = commit;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        database.queryForObject("SELECT 1", Integer.class);
        return Map.of(
            "status", "UP",
            "commit", commit,
            "message", "Expense Tracker backend is running"
        );
    }
}
