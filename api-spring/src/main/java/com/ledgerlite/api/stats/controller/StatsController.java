package com.ledgerlite.api.stats.controller;

import com.ledgerlite.api.common.security.AuthUser;
import com.ledgerlite.api.common.security.CurrentUser;
import com.ledgerlite.api.stats.service.StatsService;
import com.ledgerlite.api.stats.vo.MonthlyStatsVo;
import com.ledgerlite.api.stats.vo.OverviewVo;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "统计与洞察")
@RestController
@RequestMapping("/stats")
public class StatsController {

    private final StatsService stats;

    public StatsController(StatsService stats) {
        this.stats = stats;
    }

    @Operation(summary = "月度统计（北京时间归属，排除软删，收支汇总+分类明细）")
    @GetMapping("/monthly")
    public MonthlyStatsVo monthly(@CurrentUser AuthUser user,
                                  @RequestParam(name = "month") String month) {
        return stats.monthly(user.getId(), month);
    }

    @Operation(summary = "账户洞察（净资产 + 各账户实时余额）")
    @GetMapping("/overview")
    public OverviewVo overview(@CurrentUser AuthUser user) {
        return stats.overview(user.getId());
    }
}
