package com.example.backend.booking.controller;

import com.example.backend.booking.service.ReservationReadService;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;

import java.util.List;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class ReservationControllerTests {

    @Test
    void detailTreatsAuthorityWithoutStringValueAsNonStaff() {
        var read = mock(ReservationReadService.class);
        var controller = new ReservationController(null, read, null, null);
        GrantedAuthority authority = () -> null;
        var authentication = UsernamePasswordAuthenticationToken.authenticated(1L, null, List.of(authority));

        controller.detail(1L, authentication, "booking-code");

        verify(read).detail(1L, false, "booking-code");
    }
}
