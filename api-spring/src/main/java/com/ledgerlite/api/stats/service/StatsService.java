package com.ledgerlite.api.stats.service;

import com.ledgerlite.api.account.entity.Account;
import com.ledgerlite.api.account.service.AccountService;
import com.ledgerlite.api.common.exception.ApiException;
import com.ledgerlite.api.stats.mapper.StatsMapper;
import com.ledgerlite.api.stats.vo.CategorySliceVo;
import com.ledgerlite.api.stats.vo.MonthlyStatsVo;
import com.ledgerlite.api.stats.vo.OverviewVo;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
public class StatsService {

    private final StatsMapper stats;
    private final AccountService accountService;

    public StatsService(StatsMapper stats, AccountService accountService) {
        this.stats = stats;
        this.accountService = accountService;
    }

    /** 月度统计：SQL 聚合，金额分转字符串由 VO 注解处理 */
    public MonthlyStatsVo monthly(Long userId, String month) {
        if (month == null || !month.matches("\\d{4}-(0[1-9]|1[0-2])")) {
            throw ApiException.badRequest("月份格式应为 YYYY-MM");
        }

        Map<String, Object> totals = stats.selectMonthlyTotals(userId, month);
        long income = num(totals, "income_cents");
        long expense = num(totals, "expense_cents");

        // 分别按收入/支出总额算各自分类占比，而不是混在一起
        List<Map<String, Object>> rows = stats.selectCategoryBreakdown(userId, month);
        List<CategorySliceVo> slices = rows.stream().map(row -> {
            long amount = num(row, "amount_cents");
            String type = String.valueOf(row.get("type"));
            long typeTotal = "income".equals(type) ? income : expense;
            double percent = typeTotal == 0 ? 0 : (amount * 100.0 / typeTotal);
            return new CategorySliceVo(
                    ((Number) row.get("category_id")).longValue(),
                    String.valueOf(row.get("name")),
                    row.get("icon") == null ? "" : String.valueOf(row.get("icon")),
                    type,
                    amount,
                    percent);
        }).toList();

        MonthlyStatsVo vo = new MonthlyStatsVo();
        vo.setMonth(month);
        vo.setIncomeCents(income);
        vo.setExpenseCents(expense);
        vo.setBalanceCents(income - expense);
        vo.setTxCount(num(totals, "tx_count"));
        vo.setCategories(slices);
        return vo;
    }

    /** 账户洞察：复用账户列表的实时余额聚合，汇总净资产 */
    public OverviewVo overview(Long userId) {
        List<Account> accounts = accountService.findAll(userId);
        long total = 0;
        List<OverviewVo.AccountBalanceVo> items = new java.util.ArrayList<>();
        for (Account a : accounts) {
            long balance = a.getBalanceCents() == null ? 0L : a.getBalanceCents();
            total += balance;
            OverviewVo.AccountBalanceVo vo = new OverviewVo.AccountBalanceVo();
            vo.setId(a.getId());
            vo.setName(a.getName());
            vo.setType(a.getType());
            vo.setIsDefault(a.getIsDefault());
            vo.setBalanceCents(balance);
            items.add(vo);
        }
        OverviewVo overview = new OverviewVo();
        overview.setTotalBalanceCents(total);
        overview.setAccountCount((long) accounts.size());
        overview.setAccounts(items);
        return overview;
    }

    private static long num(Map<String, Object> row, String key) {
        Object v = row.get(key);
        return v == null ? 0L : ((Number) v).longValue();
    }
}
