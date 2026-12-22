package com.expensetracker.backend;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
class AuthController {
    private final AccountRepository accounts;
    private final PasswordEncoder passwords;

    AuthController(AccountRepository accounts, PasswordEncoder passwords) {
        this.accounts = accounts;
        this.passwords = passwords;
    }

    record Registration(
            @NotBlank @Pattern(regexp = "[a-zA-Z0-9._-]{3,32}",
                    message = "must be 3–32 letters, numbers, dots, underscores or hyphens") String username,
            @NotBlank @Size(min = 12, max = 128) String password) {}

    record Session(String username, String csrfToken) {}

    @GetMapping("/session")
    Session session(Principal principal, CsrfToken token) {
        return new Session(principal == null ? null : principal.getName(), token.getToken());
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    void register(@Valid @RequestBody Registration request) {
        accounts.saveAndFlush(new Account(request.username(), passwords.encode(request.password())));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail duplicate() {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "Choose another username.");
    }
}
