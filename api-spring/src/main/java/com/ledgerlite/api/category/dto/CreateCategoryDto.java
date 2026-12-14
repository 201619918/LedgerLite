package com.ledgerlite.api.category.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CreateCategoryDto {
    @NotBlank
    @Size(max = 50, message = "分类名最多 50 字")
    private String name;

    @Pattern(regexp = "^(expense|income)$", message = "类型必须是 expense 或 income")
    private String type;

    @Size(max = 100)
    private String icon;

    private Integer sortOrder;
}
