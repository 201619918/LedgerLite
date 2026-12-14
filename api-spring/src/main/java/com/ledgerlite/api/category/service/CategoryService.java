package com.ledgerlite.api.category.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.ledgerlite.api.category.dto.CreateCategoryDto;
import com.ledgerlite.api.category.dto.UpdateCategoryDto;
import com.ledgerlite.api.category.entity.Category;
import com.ledgerlite.api.category.mapper.CategoryMapper;
import com.ledgerlite.api.common.exception.ApiException;
import com.ledgerlite.api.common.snowflake.Snowflake;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
public class CategoryService {

    private final CategoryMapper categories;
    private final Snowflake snowflake;

    public CategoryService(CategoryMapper categories, Snowflake snowflake) {
        this.categories = categories;
        this.snowflake = snowflake;
    }

    /** 公共分类（user_id IS NULL）+ 本人私有分类 */
    public List<Category> findAll(Long userId, String type) {
        LambdaQueryWrapper<Category> wrapper = new LambdaQueryWrapper<Category>()
                .and(w -> w.isNull(Category::getUserId).or().eq(Category::getUserId, userId));
        if (type != null && !type.isBlank()) {
            wrapper.eq(Category::getType, type);
        }
        wrapper.orderByDesc(Category::getIsSystem)
                .orderByAsc(Category::getSortOrder)
                .orderByAsc(Category::getName);
        return categories.selectList(wrapper);
    }

    private Category findOwnPrivate(Long userId, Long id) {
        Category category = categories.selectOne(new LambdaQueryWrapper<Category>()
                .eq(Category::getId, id)
                .eq(Category::getIsSystem, false)
                .eq(Category::getUserId, userId));
        if (category == null) {
            throw ApiException.forbidden("该分类不可修改：公共分类由系统维护");
        }
        return category;
    }

    @Transactional
    public Category create(Long userId, CreateCategoryDto dto) {
        long dup = categories.selectCount(new LambdaQueryWrapper<Category>()
                .and(w -> w.isNull(Category::getUserId).or().eq(Category::getUserId, userId))
                .eq(Category::getName, dto.getName())
                .eq(Category::getType, dto.getType()));
        if (dup > 0) throw ApiException.conflict("同类型下分类名已存在");

        Category category = new Category();
        category.setId(snowflake.nextId());
        category.setUserId(userId);
        category.setIsSystem(false);
        category.setName(dto.getName());
        category.setType(dto.getType());
        category.setIcon(dto.getIcon());
        category.setSortOrder(dto.getSortOrder() != null ? dto.getSortOrder() : 0);
        categories.insert(category);
        return category;
    }

    @Transactional
    public Category update(Long userId, Long id, UpdateCategoryDto dto) {
        Category existing = findOwnPrivate(userId, id);

        if (dto.getName() != null || dto.getType() != null) {
            String name = dto.getName() != null ? dto.getName() : existing.getName();
            String type = dto.getType() != null ? dto.getType() : existing.getType();
            long dup = categories.selectCount(new LambdaQueryWrapper<Category>()
                    .and(w -> w.isNull(Category::getUserId).or().eq(Category::getUserId, userId))
                    .eq(Category::getName, name).eq(Category::getType, type)
                    .ne(Category::getId, id));
            if (dup > 0) throw ApiException.conflict("同类型下分类名已存在");
        }

        Category patch = new Category();
        patch.setId(id);
        patch.setName(dto.getName());
        patch.setType(dto.getType());
        patch.setIcon(dto.getIcon());
        patch.setSortOrder(dto.getSortOrder());
        categories.updateById(patch);
        return categories.selectById(id);
    }

    @Transactional
    public Map<String, Object> remove(Long userId, Long id) {
        findOwnPrivate(userId, id);
        if (categories.countActiveTransactions(id) > 0) {
            throw ApiException.badRequest("该分类下有账单，不能删除");
        }
        categories.deleteById(id);
        return Map.of("deleted", true);
    }
}
