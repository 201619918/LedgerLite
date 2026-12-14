package com.ledgerlite.api.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RegisterDto {
    @NotBlank
    @Pattern(regexp = "^\\d{11}$", message = "账号格式不正确（应为 11 位数字账号）")
    private String phone;

    @NotBlank
    @Size(min = 6, max = 64, message = "密码至少 6 位")
    private String password;

    @Email(message = "邮箱格式不正确")
    private String email;

    @Size(max = 100)
    private String nickname;
}
