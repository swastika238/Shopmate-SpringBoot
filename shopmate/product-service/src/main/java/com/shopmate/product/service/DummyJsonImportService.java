
package com.shopmate.product.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.shopmate.product.model.Category;
import com.shopmate.product.model.Product;
import com.shopmate.product.repository.CategoryRepository;
import com.shopmate.product.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class DummyJsonImportService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final RestClient restClient;

    private final Map<String, String> categoryMapping = new LinkedHashMap<>();

    public DummyJsonImportService(
            ProductRepository productRepository,
            CategoryRepository categoryRepository,
            RestClient.Builder restClientBuilder) {

        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;

        this.restClient = restClientBuilder
                .baseUrl("https://dummyjson.com")
                .build();

        categoryMapping.put("smartphones", "smartphones");
        categoryMapping.put("laptops", "laptops");
        categoryMapping.put("mobile-accessories", "accessories");
    }

    @Transactional
    public int importElectronics() {

        int importedCount = 0;

        for (Map.Entry<String, String> mapping : categoryMapping.entrySet()) {

            String apiCategory = mapping.getKey();
            String databaseCategory = mapping.getValue();

            Category category = categoryRepository.findBySlug(databaseCategory)
                    .orElseThrow(() -> new IllegalStateException(
                            "Database category not found: " + databaseCategory));

            JsonNode response = restClient.get()
                    .uri("/products/category/" + apiCategory)
                    .retrieve()
                    .body(JsonNode.class);

            if (response == null || !response.has("products")) {
                continue;
            }

            JsonNode products = response.get("products");

            for (JsonNode item : products) {

                String name = item.path("title").asText();

                if (name.isBlank()) {
                    continue;
                }

                if (productRepository.existsByNameIgnoreCaseAndCategory_Id(
                        name, category.getId())) {
                    continue;
                }

                Product product = new Product();

                product.setName(name);
                product.setDescription(
                        item.path("description").asText("Electronic product"));

                product.setPrice(
                        item.path("price").decimalValue()
                                .setScale(2, RoundingMode.HALF_UP));

                product.setStockQuantity(
                        Math.max(0, item.path("stock").asInt(0)));

                product.setImageUrl(
                        item.path("thumbnail").asText(""));

                product.setRating(
                        item.path("rating").decimalValue()
                                .setScale(1, RoundingMode.HALF_UP));

                product.setCategory(category);

                productRepository.save(product);

                importedCount++;
            }
        }

        return importedCount;
    }
}
