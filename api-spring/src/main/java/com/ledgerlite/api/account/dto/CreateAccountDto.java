package com.ledgerlite.api.account.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CreateAccountDto {
    @NotBlank
    @Size(max = 50, message = "账户名最多 50 字")
    private String name;

    @Pattern(regexp = "^(cash|bank|ewallet|credit)$", message = "账户类型不合法")
    private String type;

    private Boolean isDefault;
}
