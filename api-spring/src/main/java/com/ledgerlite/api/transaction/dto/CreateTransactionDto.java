package com.ledgerlite.api.transaction.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CreateTransactionDto {
    @NotNull
    @Pattern(regexp = "^\\d+$", message = "accountId 必须是雪花 ID 数字字符串")
    private String accountId;

    @NotNull
    @Pattern(regexp = "^\\d+$", message = "categoryId 必须是雪花 ID 数字字符串")
    private String categoryId;

    @Pattern(regexp = "^(expense|income)$", message = "类型必须是 expense 或 income")
    private String type;

    @NotNull
    @Min(value = 1, message = "金额必须大于 0")
    @Max(value = 999999999, message = "金额超出上限（最大 9999999.99 元）")
    private Long amountCents;

    @Size(max = 500)
    private String note;

    @NotNull
    @Pattern(regexp = "^\\d{4}-\\d{2}-\\d{2}T.*", message = "occurredAt 必须是 ISO 时间字符串")
    private String occurredAt;
}
