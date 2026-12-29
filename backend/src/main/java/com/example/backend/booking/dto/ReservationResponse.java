package com.example.backend.booking.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.example.backend.booking.entity.CancellationType;
import com.example.backend.booking.entity.Reservation;
import com.example.backend.booking.entity.ReservationItem;
import com.example.backend.booking.entity.ReservationStatus;
import com.example.backend.floor.dto.FloorResponses.TableReference;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;

public record ReservationResponse(long id, String code, long tableId, String tableCode, long areaId, String areaName,
                                  OffsetDateTime startTime, OffsetDateTime endTime, OffsetDateTime createdAt,
                                  int partySize, String contactName, String contactPhone, String note,
                                  ReservationStatus status, String source, BigDecimal estimatedTotal,
                                  String cancellationReason, CancellationType cancellationType, List<Item> items) {

    private static final ZoneId RESTAURANT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @JsonProperty(value = "estimatedTotalExact", access = JsonProperty.Access.READ_ONLY)
    public String estimatedTotalExact() {
        return estimatedTotal.toPlainString();
    }

    public static ReservationResponse from(Reservation order, TableReference table, List<ReservationItem> items) {
        return new ReservationResponse(order.getId(), order.getCode(), table.id(), table.code(), table.areaId(),
                table.areaName(), atRestaurant(order.getStartTime()), atRestaurant(order.getEndTime()),
                atRestaurant(order.getCreatedAt()), order.getPartySize(), order.getContactName(),
                order.getContactPhone(), order.getNote(), order.getStatus(), order.getSource(),
                order.getEstimatedTotal(), order.getCancellationReason(), order.getCancellationType(),
                items.stream().map(item -> new Item(item.getMenuItemId(), item.getItemName(), item.getUnitPrice(),
                        item.getQuantity(), item.getNote(), item.getLineTotal())).toList());
    }

    public record Item(long menuItemId, String itemName, BigDecimal unitPrice, int quantity, String note,
                       BigDecimal lineTotal) {
        @JsonProperty(value = "unitPriceExact", access = JsonProperty.Access.READ_ONLY)
        public String unitPriceExact() {
            return unitPrice.toPlainString();
        }

        @JsonProperty(value = "lineTotalExact", access = JsonProperty.Access.READ_ONLY)
        public String lineTotalExact() {
            return lineTotal.toPlainString();
        }
    }

    public record Summary(long id, String code, long tableId, String tableCode, OffsetDateTime startTime,
                          OffsetDateTime endTime, OffsetDateTime createdAt, int partySize, ReservationStatus status,
                          BigDecimal estimatedTotal) {
        @JsonProperty(value = "estimatedTotalExact", access = JsonProperty.Access.READ_ONLY)
        public String estimatedTotalExact() {
            return estimatedTotal.toPlainString();
        }

        public static Summary from(Reservation order, TableReference table) {
            return new Summary(order.getId(), order.getCode(), table.id(), table.code(),
                    atRestaurant(order.getStartTime()), atRestaurant(order.getEndTime()),
                    atRestaurant(order.getCreatedAt()), order.getPartySize(),
                    order.getStatus(), order.getEstimatedTotal());
        }
    }

    public record CustomerPage(List<Summary> items, int page, int size, long totalElements, int totalPages) {}

    public static OffsetDateTime atRestaurant(LocalDateTime time) {
        return time.atZone(RESTAURANT_ZONE).toOffsetDateTime();
    }
}
