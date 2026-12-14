package com.ledgerlite.api.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

@Data
public class LoginDto {
    @NotBlank
    @Pattern(regexp = "^\\d{11}$", message = "账号格式不正确（应为 11 位数字账号）")
    private String phone;

    @NotBlank
    private String password;
}
