package com.expensetracker.backend;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
class PlanningController {
    private final PlanningService planning;
    private final BudgetRepository budgets;
    private final RuleRepository rules;

    PlanningController(PlanningService planning, BudgetRepository budgets, RuleRepository rules) {
        this.planning = planning;
        this.budgets = budgets;
        this.rules = rules;
    }

    record BudgetInput(@NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal amount) {}
    record RuleInput(@Valid @NotNull TransactionRequest transaction,
                     @NotNull RecurringRule.Frequency frequency) {}

    @PostMapping("/overview")
    PlanningService.Overview sync() {
        return planning.sync();
    }

    @PutMapping("/budgets/{period}")
    MonthlyBudget setBudget(@PathVariable String period, @Valid @RequestBody BudgetInput input) {
        if (!period.matches("[0-9]{4}-(0[1-9]|1[0-2])") || period.startsWith("0000")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid budget month");
        }
        return budgets.save(new MonthlyBudget(Account.current(), period, input.amount()));
    }

    @DeleteMapping("/budgets/{period}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeBudget(@PathVariable String period) {
        budgets.deleteById(new MonthlyBudget.Key(Account.current(), period));
    }

    @PostMapping("/recurring")
    @ResponseStatus(HttpStatus.CREATED)
    PlanningService.Overview create(@Valid @RequestBody RuleInput input) {
        LocalDate start = input.transaction().date();
        if (start.isBefore(LocalDate.now().minusYears(1)) || start.getYear() > 9999) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid start date");
        }
        return planning.create(input.transaction(), input.frequency());
    }

    @DeleteMapping("/recurring/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void stop(@PathVariable Long id) {
        rules.delete(rules.findByIdAndOwnerName(id, Account.current())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND)));
    }
}
