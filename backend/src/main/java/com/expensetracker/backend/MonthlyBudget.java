package com.expensetracker.backend;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

@Entity
@Table(name = "account_budget")
@IdClass(MonthlyBudget.Key.class)
class MonthlyBudget {
    public record Key(String ownerName, String period) implements java.io.Serializable {}

    @Id @Column(length = 32)
    private String ownerName;
    @Id @Column(length = 7)
    public String period;

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal amount;

    protected MonthlyBudget() {}

    MonthlyBudget(String ownerName, String period, BigDecimal amount) {
        this.ownerName = ownerName;
        this.period = period;
        this.amount = amount;
    }
}

interface BudgetRepository extends JpaRepository<MonthlyBudget, MonthlyBudget.Key> {
    List<MonthlyBudget> findByOwnerName(String ownerName);
}
