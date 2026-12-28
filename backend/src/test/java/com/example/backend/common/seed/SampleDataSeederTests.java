package com.example.backend.common.seed;

import com.example.backend.chat.service.PiiSanitizer;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SampleDataSeederTests {
    @Test
    void v9AndV10PreserveLegacyRowsAndSeedOnlyFillsMissingColumns() {
        var source = new DriverManagerDataSource("jdbc:h2:mem:seed;MODE=MySQL;DB_CLOSE_DELAY=-1");
        var jdbc = new JdbcTemplate(source);
        jdbc.execute("""
                create table menu_categories(id bigint auto_increment primary key, name varchar(255),
                  description varchar(1000), sort_order int, active boolean, deleted_at timestamp);
                create table menu_items(id bigint auto_increment primary key, category_id bigint, name_vi varchar(255),
                  name_en varchar(255), price decimal(19,4), image_url varchar(500), spicy_level int, serving_size int,
                  vegetarian boolean, allergens_declared boolean, availability varchar(16), visible boolean, deleted_at timestamp);
                create table menu_item_allergens(menu_item_id bigint, allergen varchar(24));
                insert into menu_categories(name) values ('Món chính');
                insert into menu_items(category_id,name_vi) values (1,'Cơm gà Hội An');
                """);
        new ResourceDatabasePopulator(new ClassPathResource(
                "db/migration/V9__add_menu_item_description_and_tags.sql")).execute(source);
        assertEquals(1, jdbc.queryForObject("select count(*) from menu_items where description is null and tags is null", Integer.class));
        new ResourceDatabasePopulator(new ClassPathResource(
                "db/migration/V10__add_menu_item_description_en.sql")).execute(source);
        assertEquals(1, jdbc.queryForObject("select count(*) from menu_items where description_en is null", Integer.class));
        var seeder = new SampleDataSeeder(jdbc, null, null, null);
        seeder.seedMenu();
        assertEquals(34, jdbc.queryForObject("select count(*) from menu_items where description <> '' and tags <> ''", Integer.class));
        var english = jdbc.queryForList("select description_en from menu_items", String.class);
        assertEquals(34, english.stream().distinct().filter(text -> PiiSanitizer.safeForModel(text)
                && !text.isBlank() && text.length() <= 400).count());
        jdbc.update("update menu_items set description='Hand edited', tags=null, description_en='Custom' where id=1");
        jdbc.update("update menu_items set description_en=null where id=3");
        jdbc.update("update menu_items set tags='custom', description=null where id=2");
        seeder.seedMenu();
        seeder.seedMenu();
        assertEquals(34, jdbc.queryForObject("select count(*) from menu_items", Integer.class));
        assertEquals("Custom", jdbc.queryForObject("select description_en from menu_items where id=1", String.class));
        assertEquals(34, jdbc.queryForObject("select count(*) from menu_items where description_en <> ''", Integer.class));
        assertEquals("Hand edited", jdbc.queryForObject("select description from menu_items where id=1 and tags is not null", String.class));
        assertEquals("custom", jdbc.queryForObject("select tags from menu_items where id=2 and description is not null", String.class));
    }
}
