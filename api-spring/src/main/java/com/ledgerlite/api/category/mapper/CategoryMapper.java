package com.ledgerlite.api.category.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.ledgerlite.api.category.entity.Category;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface CategoryMapper extends BaseMapper<Category> {

    @Select("SELECT COUNT(*) FROM ledgerlite.ll_transaction_t WHERE category_id = #{categoryId} AND deleted_at IS NULL")
    long countActiveTransactions(Long categoryId);
}
