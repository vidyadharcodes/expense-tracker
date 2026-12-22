package com.expensetracker.backend;

import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:planning;MODE=PostgreSQL",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop"
})
class PlanningTests {
    @Test
    void monthEndRecoversAfterFebruary() {
        var request = new TransactionRequest(BigDecimal.TEN, TransactionType.INCOME,
                "Interest", null, LocalDate.of(2024, 1, 31));
        var rule = new RecurringRule("tester", request, RecurringRule.Frequency.MONTHLY);
        rule.postNext();
        assertEquals(LocalDate.of(2024, 2, 29), rule.postNext().getDate());
        assertEquals(LocalDate.of(2024, 3, 31), rule.nextDate);
    }

    @Test
    void plansAndPostsOnce(@Autowired WebApplicationContext context) throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity())
                .defaultRequest(get("/").with(user("tester")).with(csrf())).build();
        String budget = "/api/budgets/2026-01";
        mvc.perform(put(budget).contentType("application/json").content("{\"amount\":0}"))
                .andExpect(status().isBadRequest());
        mvc.perform(put(budget).contentType("application/json").content("{\"amount\":100}"))
                .andExpect(status().isOk());
        String body = """
                {"transaction":{"category":"Rent","amount":25,"type":"EXPENSE","date":"%s"},
                 "frequency":"WEEKLY"}
                """.formatted(LocalDate.now().minusDays(8));
        mvc.perform(post("/api/recurring").contentType("application/json").content(body))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.rows.length()").value(2))
                .andExpect(jsonPath("$.rules[0].nextDate").value(LocalDate.now().plusDays(6).toString()));
        mvc.perform(post("/api/overview")).andExpect(jsonPath("$.rows.length()").value(2))
                .andExpect(jsonPath("$.budgets[0].amount").value(100));
        mvc.perform(delete("/api/recurring/1")).andExpect(status().isNoContent());
        mvc.perform(delete(budget)).andExpect(status().isNoContent());
        mvc.perform(post("/api/overview")).andExpect(jsonPath("$.rows.length()").value(2))
                .andExpect(jsonPath("$.rules").isEmpty()).andExpect(jsonPath("$.budgets").isEmpty());
    }
}
