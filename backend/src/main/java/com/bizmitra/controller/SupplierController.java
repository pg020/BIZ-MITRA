package com.bizmitra.controller;

import com.bizmitra.dto.SupplierDtos;
import com.bizmitra.entity.FounderProfile;
import com.bizmitra.security.CurrentUserService;
import com.bizmitra.service.AiToolsService;
import com.bizmitra.service.SupplierService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/suppliers")
@Tag(name = "Suppliers", description = "Godown / supplier directory with source-labelled prices")
public class SupplierController {

    private final CurrentUserService currentUser;
    private final SupplierService suppliers;
    private final AiToolsService aiTools;

    public SupplierController(CurrentUserService currentUser, SupplierService suppliers, AiToolsService aiTools) {
        this.currentUser = currentUser;
        this.suppliers = suppliers;
        this.aiTools = aiTools;
    }

    @GetMapping
    public List<SupplierDtos.SupplierResponse> search(@RequestParam(required = false) String material,
                                                      @RequestParam(required = false) String location,
                                                      @RequestParam(required = false) String q) {
        return suppliers.search(material, location, q);
    }

    @PostMapping("/ai-lookup")
    public SupplierDtos.AiLookupResponse aiLookup(@Valid @RequestBody SupplierDtos.AiLookupRequest request) {
        return aiTools.lookupSuppliers(request);
    }

    @GetMapping("/{id}")
    public SupplierDtos.SupplierResponse get(@PathVariable UUID id) {
        return suppliers.get(id);
    }

    @PostMapping("/{id}/prices")
    @ResponseStatus(HttpStatus.CREATED)
    public SupplierDtos.PriceResponse submitPrice(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                                  @Valid @RequestBody SupplierDtos.CreatePriceRequest request) {
        FounderProfile profile = currentUser.require(jwt);
        return suppliers.submitPrice(profile, id, request);
    }
}
