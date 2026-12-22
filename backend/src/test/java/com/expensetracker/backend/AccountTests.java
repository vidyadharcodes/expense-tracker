package com.expensetracker.backend;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:accounts;MODE=PostgreSQL",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop"
})
class AccountTests {
    private static final String PASSWORD = "test-only-password";
    private static final String AUTH = "/api/auth/";

    private MockHttpSession signup(MockMvc mvc, String name) throws Exception {
        mvc.perform(post(AUTH + "register").with(csrf()).contentType("application/json")
                .content("{\"username\":\"" + name + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isCreated());
        return (MockHttpSession) mvc.perform(post(AUTH + "login").with(csrf())
                .param("username", name).param("password", PASSWORD))
                .andExpect(status().isNoContent()).andReturn().getRequest().getSession(false);
    }

    @Test
    void separatesAccounts(@Autowired WebApplicationContext context, @Autowired AccountRepository accounts,
                          @Autowired RuleRepository rules, @Autowired PlanningService planner) throws Exception {
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        mvc.perform(get("/api/transactions")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/overview").with(csrf())).andExpect(status().isUnauthorized());
        mvc.perform(get(AUTH + "session")).andExpect(jsonPath("$.csrfToken").isNotEmpty());
        var alice = signup(mvc, "Alice");
        var bob = signup(mvc, "bob");
        assertNotEquals(PASSWORD, accounts.findByUsername("alice").orElseThrow().passwordHash);
        mvc.perform(post(AUTH + "register").with(csrf()).contentType("application/json")
                .content("{\"username\":\"ALICE\",\"password\":\"different-password\"}"))
                .andExpect(status().isConflict());
        mvc.perform(post(AUTH + "login").with(csrf()).param("username", "alice").param("password", "wrong"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/overview").session(alice)).andExpect(status().isForbidden());
        String entry = """
                {"amount":123,"date":"%s","type":"EXPENSE","category":"Rent","ownerName":"bob"}
                """.formatted(LocalDate.now());
        mvc.perform(post("/api/recurring").session(alice).with(csrf()).contentType("application/json")
                .content("{\"frequency\":\"MONTHLY\",\"transaction\":" + entry + "}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.rows.length()").value(1));
        String budget = "/api/budgets/2026-01";
        mvc.perform(put(budget).session(alice).with(csrf()).contentType("application/json")
                .content("{\"amount\":100}")).andExpect(status().isOk());
        mvc.perform(post("/api/overview").session(bob).with(csrf()))
                .andExpect(jsonPath("$.rows").isEmpty()).andExpect(jsonPath("$.budgets").isEmpty())
                .andExpect(jsonPath("$.rules").isEmpty());
        mvc.perform(put(budget).session(bob).with(csrf()).contentType("application/json")
                .content("{\"amount\":200}")).andExpect(status().isOk());
        mvc.perform(delete(budget).session(bob).with(csrf())).andExpect(status().isNoContent());
        String url = "/api/transactions/1";
        mvc.perform(get(url).session(bob)).andExpect(status().isNotFound());
        mvc.perform(put(url).session(bob).with(csrf()).contentType("application/json").content(entry))
                .andExpect(status().isNotFound());
        mvc.perform(delete(url).session(bob).with(csrf())).andExpect(status().isNotFound());
        mvc.perform(delete("/api/recurring/1").session(bob).with(csrf())).andExpect(status().isNotFound());
        var rule = rules.findById(1L).orElseThrow();
        rule.nextDate = LocalDate.now();
        rules.save(rule);
        planner.postDue();
        mvc.perform(get("/api/transactions").session(bob)).andExpect(jsonPath("$").isEmpty());
        mvc.perform(post("/api/overview").session(alice).with(csrf()))
                .andExpect(jsonPath("$.rows.length()").value(2))
                .andExpect(jsonPath("$.budgets[0].amount").value(100))
                .andExpect(jsonPath("$.rules.length()").value(1));
        mvc.perform(post(AUTH + "logout").session(alice).with(csrf())).andExpect(status().isNoContent());
        assertTrue(alice.isInvalid());
        mvc.perform(get(AUTH + "session").session(bob)).andExpect(jsonPath("$.username").value("bob"));
    }
}
