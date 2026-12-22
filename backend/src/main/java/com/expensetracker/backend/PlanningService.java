package com.expensetracker.backend;

import java.time.LocalDate;
import java.util.List;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
class PlanningService {
    private final RuleRepository rules;
    private final TransactionRepository transactions;
    private final BudgetRepository budgets;
    private final TransactionService ledger;

    PlanningService(RuleRepository rules, TransactionRepository transactions,
                    BudgetRepository budgets, TransactionService ledger) {
        this.rules = rules;
        this.transactions = transactions;
        this.budgets = budgets;
        this.ledger = ledger;
    }

    record Overview(List<Transaction> rows, List<MonthlyBudget> budgets, List<RecurringRule> rules) {}

    public Overview create(TransactionRequest data, RecurringRule.Frequency frequency) {
        rules.save(new RecurringRule(Account.current(), data, frequency));
        return sync();
    }

    public Overview sync() {
        String owner = Account.current();
        postFor(owner);
        return new Overview(ledger.getAllTransactions(), budgets.findByOwnerName(owner),
                rules.findByOwnerNameOrderByNextDateAscIdAsc(owner));
    }

    @Scheduled(fixedDelay = 60000)
    public void postDue() {
        postFor(null);
    }

    private void postFor(String owner) {
        LocalDate today = LocalDate.now();
        // The row lock and the ledger inserts share a transaction, including on restart.
        for (RecurringRule rule : rules.due(today, owner)) {
            while (!rule.nextDate.isAfter(today)) {
                transactions.save(rule.postNext());
            }
        }
    }
}
