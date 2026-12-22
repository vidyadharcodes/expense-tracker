package com.expensetracker.backend;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record TransactionRequest(
        @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal amount,
        @NotNull TransactionType type,
        @NotBlank @Size(max = 50) String category,
        @Size(max = 255) String description,
        @NotNull LocalDate date
) {
    Transaction toTransaction() {
        return new Transaction(amount, type, category.strip(),
                description == null ? null : description.strip(), date);
    }
}
