package com.ledgerlite.api.auth.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.ledgerlite.api.common.web.BigIntAsText;
import lombok.Data;

import java.time.Instant;

@Data
@TableName("ledgerlite.ll_user_t")
public class User {
    @TableId(type = IdType.INPUT)
    @BigIntAsText
    private Long id;

    @TableField("phone")
    private String phone;

    @TableField("email")
    private String email;

    @TableField("password_hash")
    private String passwordHash;

    @TableField("openid")
    private String openid;

    @TableField("unionid")
    private String unionid;

    @TableField("nickname")
    private String nickname;

    @TableField("created_at")
    private Instant createdAt;
}
