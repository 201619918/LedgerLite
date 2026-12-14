package com.ledgerlite.api.account.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ledgerlite.api.account.entity.Account;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

import java.util.List;
import java.util.Map;

@Mapper
public interface AccountMapper extends BaseMapper<Account> {

    /** 一次聚合取所有账户的实时余额（收入-支出，软删不计），避免 N+1 */
    @Select("""
        SELECT a.id AS account_id,
               (COALESCE(SUM(CASE WHEN t.type = 'income'  THEN t.amount_cents ELSE 0 END), 0)
              - COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_cents ELSE 0 END), 0))::bigint AS balance_cents
        FROM ledgerlite.ll_account_t a
        LEFT JOIN ledgerlite.ll_transaction_t t
               ON t.account_id = a.id AND t.deleted_at IS NULL
        WHERE a.user_id = #{userId}
        GROUP BY a.id
        """)
    List<Map<String, Object>> selectBalances(Long userId);

    @Select("SELECT COUNT(*) FROM ledgerlite.ll_transaction_t WHERE account_id = #{accountId} AND deleted_at IS NULL")
    long countActiveTransactions(Long accountId);
}
