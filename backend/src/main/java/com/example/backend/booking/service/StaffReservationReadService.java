package com.example.backend.booking.service;

import com.example.backend.booking.dto.ReservationResponse;
import com.example.backend.booking.dto.StaffReservationResponses.CheckInMatch;
import com.example.backend.booking.dto.StaffReservationResponses.CheckInWindow;
import com.example.backend.booking.dto.StaffReservationResponses.Detail;
import com.example.backend.booking.dto.StaffReservationResponses.ItemWarning;
import com.example.backend.booking.dto.StaffReservationResponses.Log;
import com.example.backend.booking.dto.StaffReservationResponses.Page;
import com.example.backend.booking.dto.StaffReservationResponses.Summary;
import com.example.backend.booking.entity.Reservation;
import com.example.backend.booking.entity.ReservationStatus;
import com.example.backend.booking.repository.ReservationItemRepository;
import com.example.backend.booking.repository.ReservationLogRepository;
import com.example.backend.booking.repository.ReservationRepository;
import com.example.backend.common.exception.ResourceNotFoundException;
import com.example.backend.common.exception.ValidationException;
import com.example.backend.common.validation.VietnamesePhoneNumber;
import com.example.backend.floor.dto.FloorResponses.TableReference;
import com.example.backend.floor.service.FloorService;
import com.example.backend.menu.entity.MenuAvailability;
import com.example.backend.menu.service.MenuItemService;
import com.example.backend.menu.service.MenuItemService.BookingItem;
import jakarta.persistence.criteria.Predicate;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@Profile("!health")
@Transactional(readOnly = true)
public class StaffReservationReadService {

    private static final int PAGE_SIZE = 20;
    private static final Sort BY_ARRIVAL = Sort.by("startTime", "id");

    private final ReservationRepository orders;
    private final ReservationItemRepository items;
    private final ReservationLogRepository logs;
    private final FloorService floor;
    private final MenuItemService menu;
    private final BookingTimePolicy times;

    public StaffReservationReadService(ReservationRepository orders, ReservationItemRepository items,
                                       ReservationLogRepository logs, FloorService floor, MenuItemService menu,
                                       BookingTimePolicy times) {
        this.orders = orders;
        this.items = items;
        this.logs = logs;
        this.floor = floor;
        this.menu = menu;
        this.times = times;
    }

    public Page list(LocalDate date, ReservationStatus status, Long areaId, String keyword, int page) {
        if (page < 0 || page > Integer.MAX_VALUE / PAGE_SIZE) {
            throw new ValidationException("Invalid page", Map.of("page", "Invalid page number"));
        }
        LocalDate day = date == null ? times.now().toLocalDate() : date;
        if (day.getYear() < 1000 || day.getYear() > 9999) {
            throw new ValidationException("Invalid date", Map.of("date", "Use a date in years 1000–9999"));
        }
        List<Long> tableIds = areaId == null ? null : floor.findTableIdsByArea(areaId);
        if (tableIds != null && tableIds.isEmpty()) return new Page(day, List.of(), page, PAGE_SIZE, 0, 0);

        var result = orders.findAll(matches(day, status, tableIds, keyword), PageRequest.of(page, PAGE_SIZE, BY_ARRIVAL));
        var tables = references(result.getContent().stream().map(Reservation::getTableId).distinct().toList());
        List<Summary> rows = result.getContent().stream()
                .map(order -> summary(order, tables.get(order.getTableId()))).toList();
        return new Page(day, rows, page, PAGE_SIZE, result.getTotalElements(), result.getTotalPages());
    }

    public Detail detail(long id) {
        Reservation order = requireOrder(id);
        TableReference table = floor.findTableReferences(List.of(order.getTableId())).get(0);
        var rows = items.findAllByReservationIdOrderById(id);
        var catalog = menu.findBookingItems(rows.stream().map(item -> item.getMenuItemId()).toList())
                .stream().collect(Collectors.toMap(BookingItem::id, Function.identity()));
        List<ItemWarning> warnings = new ArrayList<>();
        for (var row : rows) {
            BookingItem item = catalog.get(row.getMenuItemId());
            if (item == null || !item.published()) {
                warnings.add(new ItemWarning(row.getMenuItemId(), row.getItemName(), "MENU_ITEM_UNAVAILABLE"));
            } else if (item.availability() == MenuAvailability.SOLD_OUT) {
                warnings.add(new ItemWarning(row.getMenuItemId(), row.getItemName(), "MENU_ITEM_SOLD_OUT"));
            }
        }
        return new Detail(ReservationResponse.from(order, table, rows), needsTableChange(order, table),
                ReservationResponse.atRestaurant(times.approvalDeadline(order.getStartTime())), checkInWindow(order), warnings);
    }

    public List<CheckInMatch> lookupForCheckIn(String rawQuery) {
        String query = rawQuery.strip();
        String compact = query.replaceAll("[\\s.()-]", "");
        boolean phoneQuery = compact.startsWith("+") || compact.matches("[0-9]+");
        String phone = phoneQuery ? VietnamesePhoneNumber.normalize(compact, "q") : null;
        String code = phoneQuery ? null : query.toUpperCase(Locale.ROOT);
        if (code != null && !code.matches("[A-Z0-9-]{1,14}")) {
            throw new ValidationException("Invalid query", Map.of("q", "Use a reservation code or a Vietnamese mobile number"));
        }
        var today = times.now().toLocalDate();
        var matches = orders.lookupForCheckIn(today.atStartOfDay(), today.plusDays(1).atStartOfDay(), code, phone);
        var tables = references(matches.stream().map(Reservation::getTableId).distinct().toList());
        return matches.stream().map(order -> new CheckInMatch(
                summary(order, tables.get(order.getTableId())), checkInWindow(order))).toList();
    }

    private CheckInWindow checkInWindow(Reservation order) {
        return new CheckInWindow(ReservationResponse.atRestaurant(times.earliestCheckIn(order.getStartTime())),
                ReservationResponse.atRestaurant(times.latestCheckIn(order.getStartTime())));
    }

    private static Summary summary(Reservation order, TableReference table) {
        return new Summary(order.getId(), order.getCode(), table.id(), table.code(), table.areaId(), table.areaName(),
                ReservationResponse.atRestaurant(order.getStartTime()), ReservationResponse.atRestaurant(order.getEndTime()),
                order.getPartySize(), order.getContactName(), order.getContactPhone(), order.getStatus(),
                needsTableChange(order, table));
    }

    public List<Log> history(long id) {
        requireOrder(id);
        var entries = logs.findByReservationIdOrderByCreatedAtAscIdAsc(id);
        var tables = references(entries.stream().flatMap(log -> Stream.of(log.getPreviousTableId(), log.getNewTableId()))
                .filter(Objects::nonNull).distinct().toList());
        return entries.stream().map(log -> new Log(log.getId(), log.getActorId(), log.getActorRole(), log.getAction(),
                log.getOldStatus(), log.getNewStatus(), log.getPreviousTableId(), tableCode(tables, log.getPreviousTableId()),
                log.getNewTableId(), tableCode(tables, log.getNewTableId()), log.getReason(),
                ReservationResponse.atRestaurant(log.getCreatedAt()))).toList();
    }

    private Reservation requireOrder(long id) {
        return orders.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("RESERVATION_NOT_FOUND", "Reservation not found"));
    }

    private Map<Long, TableReference> references(Collection<Long> ids) {
        return floor.findTableReferences(ids).stream().collect(Collectors.toMap(TableReference::id, Function.identity()));
    }

    private static String tableCode(Map<Long, TableReference> tables, Long id) {
        TableReference table = tables.get(id);
        return table == null ? null : table.code();
    }

    private static boolean needsTableChange(Reservation order, TableReference table) {
        return order.getStatus().blocksTable() && (!table.bookable() || table.capacity() < order.getPartySize());
    }

    private static Specification<Reservation> matches(LocalDate day, ReservationStatus status, List<Long> tableIds,
                                                      String rawKeyword) {
        String keyword = rawKeyword == null ? "" : rawKeyword.strip().toLowerCase(Locale.ROOT);
        String phone = keyword.replaceAll("[\\s.()-]", "");
        if (phone.startsWith("+84")) phone = "0" + phone.substring(3);
        String textPattern = contains(keyword);
        String phonePattern = contains(phone.matches("[0-9]+") ? phone : keyword);
        return (root, query, criteria) -> {
            List<Predicate> filters = new ArrayList<>();
            filters.add(criteria.between(root.get("startTime"), day.atStartOfDay(),
                    day.atTime(LocalTime.of(23, 59, 59, 999_999_000))));
            if (status != null) filters.add(criteria.equal(root.get("status"), status));
            if (tableIds != null) filters.add(root.get("tableId").in(tableIds));
            if (!keyword.isEmpty()) {
                filters.add(criteria.or(criteria.like(criteria.lower(root.get("code")), textPattern, '!'),
                        criteria.like(criteria.lower(root.get("contactName")), textPattern, '!'),
                        criteria.like(root.get("contactPhone"), phonePattern, '!')));
            }
            return criteria.and(filters.toArray(Predicate[]::new));
        };
    }

    private static String contains(String text) {
        return "%" + text.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
    }
}
