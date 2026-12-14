package com.ledgerlite.api.category.controller;

import com.ledgerlite.api.common.web.IdParser;
import com.ledgerlite.api.category.dto.CreateCategoryDto;
import com.ledgerlite.api.category.dto.UpdateCategoryDto;
import com.ledgerlite.api.category.entity.Category;
import com.ledgerlite.api.category.service.CategoryService;
import com.ledgerlite.api.common.security.AuthUser;
import com.ledgerlite.api.common.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Tag(name = "分类")
@RestController
@RequestMapping("/categories")
public class CategoryController {

    private final CategoryService categories;

    public CategoryController(CategoryService categories) {
        this.categories = categories;
    }

    @Operation(summary = "分类列表（公共+私有）")
    @GetMapping
    public List<Category> findAll(@CurrentUser AuthUser user,
                                  @RequestParam(required = false) String type) {
        return categories.findAll(user.getId(), type);
    }

    @Operation(summary = "创建私有分类")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Category create(@CurrentUser AuthUser user, @Valid @RequestBody CreateCategoryDto dto) {
        return categories.create(user.getId(), dto);
    }

    @Operation(summary = "更新私有分类（公共分类不可改）")
    @PatchMapping("/{id}")
    public Category update(@CurrentUser AuthUser user, @PathVariable String id,
                           @Valid @RequestBody UpdateCategoryDto dto) {
        return categories.update(user.getId(), IdParser.parse(id), dto);
    }

    @Operation(summary = "删除私有分类（有账单时禁止）")
    @DeleteMapping("/{id}")
    public Map<String, Object> remove(@CurrentUser AuthUser user, @PathVariable String id) {
        return categories.remove(user.getId(), IdParser.parse(id));
    }
}
