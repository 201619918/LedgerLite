package com.ledgerlite.api.auth.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/** 小程序登录：wx.login() 拿到的临时 code */
@Data
public class WechatLoginDto {
    @NotBlank(message = "code 不能为空")
    private String code;

    /** 可选：用户授权后的昵称 */
    private String nickname;
}
