package com.ledgerlite.api.account.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.ledgerlite.api.account.dto.CreateAccountDto;
import com.ledgerlite.api.account.dto.UpdateAccountDto;
import com.ledgerlite.api.account.entity.Account;
import com.ledgerlite.api.account.mapper.AccountMapper;
import com.ledgerlite.api.common.exception.ApiException;
import com.ledgerlite.api.common.snowflake.Snowflake;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class AccountService {

    private final AccountMapper accounts;
    private final Snowflake snowflake;

    public AccountService(AccountMapper accounts, Snowflake snowflake) {
        this.accounts = accounts;
        this.snowflake = snowflake;
    }

    /** 列表 + 实时余额：一次聚合查询填充，顺序默认账户优先 */
    public List<Account> findAll(Long userId) {
        List<Account> list = accounts.selectList(new LambdaQueryWrapper<Account>()
                .eq(Account::getUserId, userId)
                .orderByDesc(Account::getIsDefault)
                .orderByAsc(Account::getName));

        Map<Long, Long> balanceMap = accounts.selectBalances(userId).stream()
                .collect(Collectors.toMap(
                        m -> ((Number) m.get("account_id")).longValue(),
                        m -> ((Number) m.get("balance_cents")).longValue(),
                        (a, b) -> a));
        list.forEach(a -> a.setBalanceCents(balanceMap.getOrDefault(a.getId(), 0L)));
        return list;
    }

    public Account findOne(Long userId, Long id) {
        Account account = accounts.selectOne(new LambdaQueryWrapper<Account>()
                .eq(Account::getId, id).eq(Account::getUserId, userId));
        if (account == null) throw ApiException.notFound("账户不存在");
        return account;
    }

    @Transactional
    public Account create(Long userId, CreateAccountDto dto) {
        long dup = accounts.selectCount(new LambdaQueryWrapper<Account>()
                .eq(Account::getUserId, userId).eq(Account::getName, dto.getName()));
        if (dup > 0) throw ApiException.conflict("账户名已存在");

        if (Boolean.TRUE.equals(dto.getIsDefault())) {
            clearDefault(userId, null);
        }

        Account account = new Account();
        account.setId(snowflake.nextId());
        account.setUserId(userId);
        account.setName(dto.getName());
        account.setType(dto.getType());
        account.setIsDefault(dto.getIsDefault() != null && dto.getIsDefault());
        accounts.insert(account);
        return account;
    }

    @Transactional
    public Account update(Long userId, Long id, UpdateAccountDto dto) {
        findOne(userId, id);

        if (dto.getName() != null) {
            long dup = accounts.selectCount(new LambdaQueryWrapper<Account>()
                    .eq(Account::getUserId, userId).eq(Account::getName, dto.getName())
                    .ne(Account::getId, id));
            if (dup > 0) throw ApiException.conflict("账户名已存在");
        }
        if (Boolean.TRUE.equals(dto.getIsDefault())) {
            clearDefault(userId, id);
        }

        Account patch = new Account();
        patch.setId(id);
        patch.setName(dto.getName());
        patch.setType(dto.getType());
        patch.setIsDefault(dto.getIsDefault());
        accounts.updateById(patch);
        return findOne(userId, id);
    }

    @Transactional
    public Map<String, Object> remove(Long userId, Long id) {
        findOne(userId, id);
        if (accounts.countActiveTransactions(id) > 0) {
            throw ApiException.conflict("该账户下有账单，不能删除");
        }
        accounts.deleteById(id);
        return Map.of("deleted", true);
    }

    private void clearDefault(Long userId, Long exceptId) {
        LambdaUpdateWrapper<Account> wrapper = new LambdaUpdateWrapper<Account>()
                .eq(Account::getUserId, userId)
                .eq(Account::getIsDefault, true)
                .set(Account::getIsDefault, false);
        if (exceptId != null) wrapper.ne(Account::getId, exceptId);
        accounts.update(null, wrapper);
    }
}
