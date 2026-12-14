package com.ledgerlite.api.auth.controller;

import com.ledgerlite.api.auth.dto.LoginDto;
import com.ledgerlite.api.auth.dto.RegisterDto;
import com.ledgerlite.api.auth.dto.WechatLoginDto;
import com.ledgerlite.api.auth.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@Tag(name = "认证")
@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @Operation(summary = "注册")
    @PostMapping("/register")
    public Map<String, Object> register(@Valid @RequestBody RegisterDto dto) {
        return auth.register(dto);
    }

    @Operation(summary = "登录")
    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody LoginDto dto) {
        return auth.login(dto);
    }

    @Operation(summary = "微信小程序登录")
    @PostMapping("/wechat/login")
    public Map<String, Object> wechatLogin(@Valid @RequestBody WechatLoginDto dto) {
        return auth.wechatLogin(dto);
    }
}
