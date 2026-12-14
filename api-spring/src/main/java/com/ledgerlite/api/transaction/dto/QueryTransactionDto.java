package com.ledgerlite.api.transaction.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class QueryTransactionDto {
    @Pattern(regexp = "^(expense|income)$")
    private String type;

    @Pattern(regexp = "^\\d+$", message = "accountId 必须是数字字符串")
    private String accountId;

    @Pattern(regexp = "^\\d+$", message = "categoryId 必须是数字字符串")
    private String categoryId;

    @Pattern(regexp = "^\\d{4}-\\d{2}$", message = "month 格式应为 YYYY-MM")
    private String month;

    @Pattern(regexp = "^\\d{4}-\\d{2}-\\d{2}$", message = "fromDate 格式应为 YYYY-MM-DD")
    private String fromDate;

    @Pattern(regexp = "^\\d{4}-\\d{2}-\\d{2}$", message = "toDate 格式应为 YYYY-MM-DD")
    private String toDate;

    @Min(1)
    private Integer page = 1;

    @Min(1)
    @Max(100)
    private Integer pageSize = 20;
}
