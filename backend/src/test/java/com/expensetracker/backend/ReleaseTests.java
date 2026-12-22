package com.expensetracker.backend;

import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:release;MODE=PostgreSQL",
    "spring.datasource.password=", "spring.jpa.hibernate.ddl-auto=create-drop"
})
class ReleaseTests {
    private final MockMvc mvc;

    @Autowired
    ReleaseTests(WebApplicationContext context) {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void publicReadinessDoesNotExposeDatabaseName() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.database").doesNotExist());
        mvc.perform(get("/api/health/db")).andExpect(status().isUnauthorized());
    }

    @ParameterizedTest
    @ValueSource(strings = {"0000-01", "2025-13", "2025-00", "2025-1"})
    void rejectsInvalidPeriods(String month) throws Exception {
        mvc.perform(put("/api/budgets/" + month).with(user("test")).with(csrf())
                .contentType("application/json").content("{\"amount\": 42}"))
                .andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @CsvSource({"ab,correct-length", "invalid!,correct-length", "tester,short"})
    void rejectsInvalidRegistration(String name, String password) throws Exception {
        mvc.perform(post("/api/auth/register").with(csrf()).contentType("application/json")
                .content("{\"username\":\"" + name + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @CsvSource({"DAILY,2024-03-01", "WEEKLY,2024-03-07", "MONTHLY,2024-03-29", "YEARLY,2025-02-28"})
    void recurrenceFromLeapDay(RecurringRule.Frequency frequency, LocalDate next) {
        var request = new TransactionRequest(BigDecimal.ONE, TransactionType.EXPENSE, "Travel",
                null, LocalDate.of(2024, 2, 29));
        var rule = new RecurringRule("tester", request, frequency);
        assertEquals(request.date(), rule.postNext().getDate());
        assertEquals(next, rule.nextDate);
    }
}
