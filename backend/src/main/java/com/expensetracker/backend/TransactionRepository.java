
package com.expensetracker.backend;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface TransactionRepository
        extends JpaRepository<Transaction, Long> {
    List<Transaction> findByOwnerNameOrderByDateDescIdDesc(String ownerName);
    Optional<Transaction> findByIdAndOwnerName(Long id, String ownerName);
}
