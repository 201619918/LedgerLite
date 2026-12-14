package com.ledgerlite.api.transaction.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.ledgerlite.api.account.entity.Account;
import com.ledgerlite.api.account.mapper.AccountMapper;
import com.ledgerlite.api.category.entity.Category;
import com.ledgerlite.api.category.mapper.CategoryMapper;
import com.ledgerlite.api.common.exception.ApiException;
import com.ledgerlite.api.common.snowflake.Snowflake;
import com.ledgerlite.api.common.time.DateLimit;
import com.ledgerlite.api.transaction.dto.CreateTransactionDto;
import com.ledgerlite.api.transaction.dto.QueryTransactionDto;
import com.ledgerlite.api.transaction.dto.UpdateTransactionDto;
import com.ledgerlite.api.transaction.entity.Transaction;
import com.ledgerlite.api.transaction.mapper.TransactionMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class TransactionService {

    private final TransactionMapper transactions;
    private final AccountMapper accounts;
    private final CategoryMapper categories;
    private final Snowflake snowflake;

    public TransactionService(TransactionMapper transactions, AccountMapper accounts,
                              CategoryMapper categories, Snowflake snowflake) {
        this.transactions = transactions;
        this.accounts = accounts;
        this.categories = categories;
        this.snowflake = snowflake;
    }

    public Map<String, Object> findAll(Long userId, QueryTransactionDto query) {
        LambdaQueryWrapper<Transaction> wrapper = new LambdaQueryWrapper<Transaction>()
                .eq(Transaction::getUserId, userId)
                .isNull(Transaction::getDeletedAt);
        if (query.getType() != null && !query.getType().isBlank()) {
            wrapper.eq(Transaction::getType, query.getType());
        }
        if (query.getAccountId() != null) {
            wrapper.eq(Transaction::getAccountId, Long.parseLong(query.getAccountId()));
        }
        if (query.getCategoryId() != null) {
            wrapper.eq(Transaction::getCategoryId, Long.parseLong(query.getCategoryId()));
        }
        if (query.getMonth() != null && !query.getMonth().isBlank()) {
            int year = Integer.parseInt(query.getMonth().substring(0, 4));
            int month = Integer.parseInt(query.getMonth().substring(5, 7));
            Instant start = Instant.parse(String.format("%04d-%02d-01T00:00:00Z", year, month));
            Instant end = month == 12
                    ? Instant.parse(String.format("%04d-01-01T00:00:00Z", year + 1))
                    : Instant.parse(String.format("%04d-%02d-01T00:00:00Z", year, month + 1));
            wrapper.ge(Transaction::getOccurredAt, start).lt(Transaction::getOccurredAt, end);
        }
        // 日期区间（北京时间自然日）：结束日期不得晚于今天，且开始不晚于结束
        String from = query.getFromDate();
        String to = query.getToDate();
        if (to != null && !to.isBlank()) DateLimit.assertNotFutureDay(to, "结束日期");
        if (from != null && !from.isBlank()) {
            DateLimit.assertNotFutureDay(from, "开始日期");
            if (to != null && !to.isBlank() && from.compareTo(to) > 0) {
                throw ApiException.badRequest("开始日期不能晚于结束日期");
            }
            wrapper.ge(Transaction::getOccurredAt, DateLimit.dayStart(from));
        }
        if (to != null && !to.isBlank()) {
            wrapper.lt(Transaction::getOccurredAt, DateLimit.nextDayStart(to));
        }
        wrapper.orderByDesc(Transaction::getOccurredAt).orderByDesc(Transaction::getId);

        int page = query.getPage() != null ? query.getPage() : 1;
        int pageSize = query.getPageSize() != null ? query.getPageSize() : 20;
        IPage<Transaction> result = transactions.selectPage(new Page<>(page, pageSize), wrapper);

        List<Transaction> items = fillRefs(result.getRecords());
        long total = result.getTotal();

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("items", items);
        body.put("total", total);
        body.put("page", page);
        body.put("pageSize", pageSize);
        body.put("totalPages", (long) Math.ceil((double) total / pageSize));
        return body;
    }

    public Transaction findOne(Long userId, Long id) {
        Transaction tx = transactions.selectOne(new LambdaQueryWrapper<Transaction>()
                .eq(Transaction::getId, id).eq(Transaction::getUserId, userId)
                .isNull(Transaction::getDeletedAt));
        if (tx == null) throw ApiException.notFound("账单不存在");
        fillRefs(List.of(tx));
        return tx;
    }

    @Transactional
    public Transaction create(Long userId, CreateTransactionDto dto) {
        long accountId = Long.parseLong(dto.getAccountId());
        long categoryId = Long.parseLong(dto.getCategoryId());
        validateRefs(userId, accountId, categoryId, dto.getType());
        DateLimit.assertNotFutureInstant(dto.getOccurredAt(), "记账日期");

        Transaction tx = new Transaction();
        tx.setId(snowflake.nextId());
        tx.setUserId(userId);
        tx.setAccountId(accountId);
        tx.setCategoryId(categoryId);
        tx.setType(dto.getType());
        tx.setAmountCents(dto.getAmountCents());
        tx.setNote(dto.getNote());
        tx.setOccurredAt(Instant.parse(dto.getOccurredAt()));
        transactions.insert(tx);
        return findOne(userId, tx.getId());
    }

    @Transactional
    public Transaction update(Long userId, Long id, UpdateTransactionDto dto) {
        Transaction existing = findOne(userId, id);
        long accountId = dto.getAccountId() != null ? Long.parseLong(dto.getAccountId()) : existing.getAccountId();
        long categoryId = dto.getCategoryId() != null ? Long.parseLong(dto.getCategoryId()) : existing.getCategoryId();
        String type = dto.getType() != null ? dto.getType() : existing.getType();
        validateRefs(userId, accountId, categoryId, type);
        if (dto.getOccurredAt() != null) {
            DateLimit.assertNotFutureInstant(dto.getOccurredAt(), "记账日期");
        }

        Transaction patch = new Transaction();
        patch.setId(id);
        patch.setAccountId(accountId);
        patch.setCategoryId(categoryId);
        patch.setType(type);
        patch.setAmountCents(dto.getAmountCents());
        patch.setNote(dto.getNote());
        patch.setOccurredAt(dto.getOccurredAt() != null ? Instant.parse(dto.getOccurredAt()) : null);
        transactions.updateById(patch);
        return findOne(userId, id);
    }

    @Transactional
    public Map<String, Object> remove(Long userId, Long id) {
        findOne(userId, id);
        Transaction patch = new Transaction();
        patch.setId(id);
        patch.setDeletedAt(Instant.now());
        transactions.updateById(patch);
        return Map.of("deleted", true);
    }

    private void validateRefs(Long userId, Long accountId, Long categoryId, String type) {
        long accountCount = accounts.selectCount(new LambdaQueryWrapper<Account>()
                .eq(Account::getId, accountId).eq(Account::getUserId, userId));
        if (accountCount == 0) throw ApiException.badRequest("账户不存在或不属于当前用户");

        Category category = categories.selectOne(new LambdaQueryWrapper<Category>()
                .eq(Category::getId, categoryId)
                .and(w -> w.isNull(Category::getUserId).or().eq(Category::getUserId, userId)));
        if (category == null) throw ApiException.badRequest("分类不存在或无权使用");
        if (!category.getType().equals(type)) {
            throw ApiException.badRequest("分类类型与收支类型不匹配");
        }
    }

    /** 批量填充账户/分类摘要，避免 N+1 */
    private List<Transaction> fillRefs(List<Transaction> items) {
        if (items.isEmpty()) return items;
        Set<Long> accountIds = items.stream().map(Transaction::getAccountId).collect(Collectors.toSet());
        Set<Long> categoryIds = items.stream().map(Transaction::getCategoryId).collect(Collectors.toSet());

        Map<Long, Transaction.Ref> accountMap = new HashMap<>();
        for (Account a : accounts.selectBatchIds(accountIds)) {
            Transaction.Ref ref = new Transaction.Ref();
            ref.setId(a.getId());
            ref.setName(a.getName());
            ref.setType(a.getType());
            accountMap.put(a.getId(), ref);
        }
        Map<Long, Transaction.Ref> categoryMap = new HashMap<>();
        for (Category c : categories.selectBatchIds(categoryIds)) {
            Transaction.Ref ref = new Transaction.Ref();
            ref.setId(c.getId());
            ref.setName(c.getName());
            ref.setType(c.getType());
            ref.setIcon(c.getIcon());
            categoryMap.put(c.getId(), ref);
        }
        items.forEach(tx -> {
            tx.setAccount(accountMap.get(tx.getAccountId()));
            tx.setCategory(categoryMap.get(tx.getCategoryId()));
        });
        return items;
    }
}
