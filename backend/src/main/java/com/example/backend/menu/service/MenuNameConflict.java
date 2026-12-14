package com.example.backend.menu.service;

import org.springframework.dao.DataIntegrityViolationException;

import java.sql.SQLException;

final class MenuNameConflict {

    private MenuNameConflict() {}

    static boolean isDuplicate(DataIntegrityViolationException exception) {
        return exception.getMostSpecificCause() instanceof SQLException sql
                && ("23505".equals(sql.getSQLState()) || sql.getErrorCode() == 1062);
    }
}
