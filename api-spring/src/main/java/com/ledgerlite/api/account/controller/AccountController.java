package com.ledgerlite.api.account.controller;

import com.ledgerlite.api.account.dto.CreateAccountDto;
import com.ledgerlite.api.account.dto.UpdateAccountDto;
import com.ledgerlite.api.account.entity.Account;
import com.ledgerlite.api.account.service.AccountService;
import com.ledgerlite.api.common.security.AuthUser;
import com.ledgerlite.api.common.security.CurrentUser;
import com.ledgerlite.api.common.web.IdParser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Tag(name = "账户")
@RestController
@RequestMapping("/accounts")
public class AccountController {

    private final AccountService accounts;

    public AccountController(AccountService accounts) {
        this.accounts = accounts;
    }

    @Operation(summary = "账户列表（含实时余额）")
    @GetMapping
    public List<Account> findAll(@CurrentUser AuthUser user) {
        return accounts.findAll(user.getId());
    }

    @Operation(summary = "账户详情")
    @GetMapping("/{id}")
    public Account findOne(@CurrentUser AuthUser user, @PathVariable String id) {
        return accounts.findOne(user.getId(), parseId(id));
    }

    @Operation(summary = "创建账户")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Account create(@CurrentUser AuthUser user, @Valid @RequestBody CreateAccountDto dto) {
        return accounts.create(user.getId(), dto);
    }

    @Operation(summary = "更新账户")
    @PatchMapping("/{id}")
    public Account update(@CurrentUser AuthUser user, @PathVariable String id,
                          @Valid @RequestBody UpdateAccountDto dto) {
        return accounts.update(user.getId(), parseId(id), dto);
    }

    @Operation(summary = "删除账户（有账单时禁止）")
    @DeleteMapping("/{id}")
    public Map<String, Object> remove(@CurrentUser AuthUser user, @PathVariable String id) {
        return accounts.remove(user.getId(), parseId(id));
    }

    static Long parseId(String value) {
        return IdParser.parse(value);
    }
}
