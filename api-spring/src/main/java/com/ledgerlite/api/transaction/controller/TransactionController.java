package com.ledgerlite.api.transaction.controller;

import com.ledgerlite.api.common.web.IdParser;
import com.ledgerlite.api.common.security.AuthUser;
import com.ledgerlite.api.common.security.CurrentUser;
import com.ledgerlite.api.transaction.dto.CreateTransactionDto;
import com.ledgerlite.api.transaction.dto.QueryTransactionDto;
import com.ledgerlite.api.transaction.dto.UpdateTransactionDto;
import com.ledgerlite.api.transaction.entity.Transaction;
import com.ledgerlite.api.transaction.service.TransactionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@Tag(name = "账单")
@RestController
@RequestMapping("/transactions")
public class TransactionController {

    private final TransactionService transactions;

    public TransactionController(TransactionService transactions) {
        this.transactions = transactions;
    }

    @Operation(summary = "账单列表（筛选+分页，软删自动排除）")
    @GetMapping
    public Map<String, Object> findAll(@CurrentUser AuthUser user, @Valid QueryTransactionDto query) {
        return transactions.findAll(user.getId(), query);
    }

    @Operation(summary = "账单详情")
    @GetMapping("/{id}")
    public Transaction findOne(@CurrentUser AuthUser user, @PathVariable String id) {
        return transactions.findOne(user.getId(), IdParser.parse(id));
    }

    @Operation(summary = "记一笔")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Transaction create(@CurrentUser AuthUser user, @Valid @RequestBody CreateTransactionDto dto) {
        return transactions.create(user.getId(), dto);
    }

    @Operation(summary = "编辑账单")
    @PatchMapping("/{id}")
    public Transaction update(@CurrentUser AuthUser user, @PathVariable String id,
                              @Valid @RequestBody UpdateTransactionDto dto) {
        return transactions.update(user.getId(), IdParser.parse(id), dto);
    }

    @Operation(summary = "软删除账单")
    @DeleteMapping("/{id}")
    public Map<String, Object> remove(@CurrentUser AuthUser user, @PathVariable String id) {
        return transactions.remove(user.getId(), IdParser.parse(id));
    }
}
