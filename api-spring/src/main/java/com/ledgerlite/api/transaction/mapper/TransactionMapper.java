package com.ledgerlite.api.transaction.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ledgerlite.api.transaction.entity.Transaction;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface TransactionMapper extends BaseMapper<Transaction> {
}
