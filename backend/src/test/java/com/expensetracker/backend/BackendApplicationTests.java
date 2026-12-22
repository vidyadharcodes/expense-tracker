package com.expensetracker.backend;

import org.junit.jupiter.api.Test;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:tracker;MODE=PostgreSQL",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class BackendApplicationTests {
    private static final String URL = "/api/transactions";
    private static final String BODY = """
            {"amount":12.34,"category":" Food ","type":"EXPENSE","date":"2026-01-02"}
            """;

    @Test
    void validatesAndPersists(@Autowired WebApplicationContext context) throws Exception {
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity())
                .defaultRequest(get("/").with(user("tester")).with(csrf())).build();
        for (String invalid : new String[]{BODY.replace("12.34", "-1"), BODY.replace("12.34", "1.234"),
                BODY.replace("Food", ""), BODY.replace("EXPENSE", "UNKNOWN")}) {
            mvc.perform(post(URL).contentType("application/json").content(invalid))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(post(URL).contentType("application/json").content(BODY))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.category").value("Food"));
        mvc.perform(post(URL).contentType("application/json").content(BODY.replace("01-02", "02-02")))
                .andExpect(status().isCreated());
        mvc.perform(get(URL)).andExpect(jsonPath("$[0].date").value("2026-02-02"));
        mvc.perform(put(URL + "/1").contentType("application/json").content(BODY.replace("Food", "Rent")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.category").value("Rent"));
        mvc.perform(delete(URL + "/1")).andExpect(status().isNoContent());
        mvc.perform(get(URL + "/1")).andExpect(status().isNotFound());
    }
}
