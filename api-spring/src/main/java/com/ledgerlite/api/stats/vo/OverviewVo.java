package com.ledgerlite.api.stats.vo;

import com.ledgerlite.api.common.web.BigIntAsText;
import lombok.Data;

import java.util.List;

/** 账户洞察：净资产 + 各账户实时余额 */
@Data
public class OverviewVo {
    /** 净资产 = 各账户余额之和（收入-支出，软删不计） */
    @BigIntAsText
    private Long totalBalanceCents;
    private Long accountCount;
    private List<AccountBalanceVo> accounts;

    @Data
    public static class AccountBalanceVo {
        @BigIntAsText
        private Long id;
        private String name;
        private String type;
        private Boolean isDefault;
        @BigIntAsText
        private Long balanceCents;
    }
}
