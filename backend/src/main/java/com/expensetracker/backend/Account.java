package com.expensetracker.backend;

import jakarta.persistence.*;
import java.util.Locale;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.context.SecurityContextHolder;

@Entity
@Table(name = "tracker_account")
class Account {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, updatable = false, length = 32)
    String username;

    @Column(nullable = false)
    String passwordHash;

    protected Account() {}

    Account(String username, String passwordHash) {
        this.username = normalize(username);
        this.passwordHash = passwordHash;
    }

    static String normalize(String name) {
        return name.trim().toLowerCase(Locale.ROOT);
    }

    static String current() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()
                || !(auth.getPrincipal() instanceof org.springframework.security.core.userdetails.UserDetails)) {
            throw new AuthenticationCredentialsNotFoundException("Sign in required");
        }
        return auth.getName();
    }
}

interface AccountRepository extends JpaRepository<Account, Long> {
    Optional<Account> findByUsername(String username);
}
