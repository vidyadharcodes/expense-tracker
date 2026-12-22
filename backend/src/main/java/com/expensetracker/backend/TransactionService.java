package com.expensetracker.backend;

import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class TransactionService {

    private final TransactionRepository transactionRepository;

    public TransactionService(TransactionRepository transactionRepository) {
        this.transactionRepository = transactionRepository;
    }

    public List<Transaction> getAllTransactions() {
        return transactionRepository.findByOwnerNameOrderByDateDescIdDesc(Account.current());
    }

    public Transaction getTransactionById(Long id) {
        return transactionRepository.findByIdAndOwnerName(id, Account.current())
                .orElseThrow(TransactionNotFound::new);
    }

    public Transaction createTransaction(Transaction transaction) {
        transaction.assignTo(Account.current());
        return transactionRepository.save(transaction);
    }

    public void deleteTransaction(Long id) {
        transactionRepository.delete(getTransactionById(id));
    }

    public Transaction updateTransaction(
            Long id,
            Transaction updatedTransaction
    ) {
        Transaction existing = getTransactionById(id);

        existing.setAmount(updatedTransaction.getAmount());
        existing.setType(updatedTransaction.getType());
        existing.setCategory(updatedTransaction.getCategory());
        existing.setDescription(updatedTransaction.getDescription());
        existing.setDate(updatedTransaction.getDate());

        return transactionRepository.save(existing);
    }
}
