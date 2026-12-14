package com.ledgerlite.api.auth.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.ledgerlite.api.auth.dto.LoginDto;
import com.ledgerlite.api.auth.dto.RegisterDto;
import com.ledgerlite.api.auth.dto.WechatLoginDto;
import com.ledgerlite.api.auth.entity.User;
import com.ledgerlite.api.auth.mapper.UserMapper;
import com.ledgerlite.api.account.entity.Account;
import com.ledgerlite.api.account.mapper.AccountMapper;
import com.ledgerlite.api.common.exception.ApiException;
import com.ledgerlite.api.common.security.JwtService;
import com.ledgerlite.api.common.snowflake.Snowflake;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class AuthService {

    private final UserMapper users;
    private final AccountMapper accounts;
    private final JwtService jwt;
    private final Snowflake snowflake;
    private final WechatService wechat;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(10);

    public AuthService(UserMapper users, AccountMapper accounts, JwtService jwt,
                       Snowflake snowflake, WechatService wechat) {
        this.users = users;
        this.accounts = accounts;
        this.jwt = jwt;
        this.snowflake = snowflake;
        this.wechat = wechat;
    }

    @Transactional
    public Map<String, Object> register(RegisterDto dto) {
        LambdaQueryWrapper<User> dup = new LambdaQueryWrapper<User>().eq(User::getPhone, dto.getPhone());
        if (dto.getEmail() != null && !dto.getEmail().isBlank()) {
            dup.or().eq(User::getEmail, dto.getEmail());
        }
        if (users.selectCount(dup) > 0) {
            throw ApiException.conflict("手机号或邮箱已被注册");
        }

        User user = new User();
        user.setId(snowflake.nextId());
        user.setPhone(dto.getPhone());
        user.setEmail(dto.getEmail());
        user.setPasswordHash(encoder.encode(dto.getPassword()));
        user.setNickname(dto.getNickname());
        users.insert(user);

        // 注册即创建默认账户，与 NestJS 版行为一致
        Account defaultAccount = new Account();
        defaultAccount.setId(snowflake.nextId());
        defaultAccount.setUserId(user.getId());
        defaultAccount.setName("默认账户");
        defaultAccount.setType("cash");
        defaultAccount.setIsDefault(true);
        accounts.insert(defaultAccount);

        return buildTokenResponse(user);
    }

    public Map<String, Object> login(LoginDto dto) {
        User user = users.selectOne(new LambdaQueryWrapper<User>().eq(User::getPhone, dto.getPhone()));
        if (user == null || user.getPasswordHash() == null
                || !encoder.matches(dto.getPassword(), user.getPasswordHash())) {
            throw ApiException.unauthorized("手机号或密码错误");
        }
        return buildTokenResponse(user);
    }

    /** 小程序登录：code 换 openid，已存在则直接登录，不存在则自动建号。 */
    @Transactional
    public Map<String, Object> wechatLogin(WechatLoginDto dto) {
        Map<String, Object> session = wechat.code2session(dto.getCode());
        String openid = String.valueOf(session.get("openid"));
        Object unionObj = session.get("unionid");
        String unionid = unionObj == null ? null : String.valueOf(unionObj);

        User user = users.selectOne(new LambdaQueryWrapper<User>().eq(User::getOpenid, openid));
        if (user == null) {
            user = new User();
            user.setId(snowflake.nextId());
            user.setOpenid(openid);
            user.setUnionid(unionid);
            user.setNickname(dto.getNickname() == null || dto.getNickname().isBlank()
                    ? "微信用户" : dto.getNickname());
            users.insert(user);

            Account defaultAccount = new Account();
            defaultAccount.setId(snowflake.nextId());
            defaultAccount.setUserId(user.getId());
            defaultAccount.setName("默认账户");
            defaultAccount.setType("cash");
            defaultAccount.setIsDefault(true);
            accounts.insert(defaultAccount);
        }

        Map<String, Object> result = buildTokenResponse(user);
        // 小程序端展示用，避免返回空 phone 造成困惑
        @SuppressWarnings("unchecked")
        Map<String, Object> safeUser = (Map<String, Object>) result.get("user");
        safeUser.put("nickname", user.getNickname());
        return result;
    }

    private Map<String, Object> buildTokenResponse(User user) {
        Map<String, Object> safeUser = new LinkedHashMap<>();
        safeUser.put("id", String.valueOf(user.getId()));
        safeUser.put("phone", user.getPhone());

        Map<String, Object> result = new LinkedHashMap<>();
        // 微信用户没有手机号，JWT 的 phone claim 用空串占位，拦截器只依赖 sub
        result.put("accessToken", jwt.sign(user.getId(), user.getPhone() == null ? "" : user.getPhone()));
        result.put("user", safeUser);
        return result;
    }
}
