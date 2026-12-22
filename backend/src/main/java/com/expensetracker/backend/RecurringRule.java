package com.expensetracker.backend;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

@Entity
class RecurringRule {
    enum Frequency { DAILY, WEEKLY, MONTHLY, YEARLY }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(length = 32, updatable = false)
    private String ownerName;
    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal amount;
    @Enumerated(EnumType.STRING)
    public TransactionType type;
    public String category;
    public String description;
    @Enumerated(EnumType.STRING)
    public Frequency frequency;
    public LocalDate startDate;
    public LocalDate nextDate;
    private long occurrence;

    protected RecurringRule() {}

    RecurringRule(String ownerName, TransactionRequest data, Frequency frequency) {
        this.ownerName = ownerName;
        amount = data.amount();
        type = data.type();
        category = data.category().strip();
        description = data.description() == null ? null : data.description().strip();
        startDate = nextDate = data.date();
        this.frequency = frequency;
    }

    Transaction postNext() {
        var entry = new Transaction(amount, type, category, description, nextDate);
        entry.assignTo(ownerName);
        // Always calculate from the original day so February doesn't shift March.
        occurrence++;
        nextDate = switch (frequency) {
            case DAILY -> startDate.plusDays(occurrence);
            case WEEKLY -> startDate.plusWeeks(occurrence);
            case MONTHLY -> startDate.plusMonths(occurrence);
            case YEARLY -> startDate.plusYears(occurrence);
        };
        return entry;
    }
}

interface RuleRepository extends JpaRepository<RecurringRule, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from RecurringRule r where r.ownerName is not null and " +
           "(:owner is null or r.ownerName = :owner) and r.nextDate <= :today order by r.id")
    List<RecurringRule> due(LocalDate today, String owner);

    List<RecurringRule> findByOwnerNameOrderByNextDateAscIdAsc(String ownerName);
    java.util.Optional<RecurringRule> findByIdAndOwnerName(Long id, String ownerName);
}
