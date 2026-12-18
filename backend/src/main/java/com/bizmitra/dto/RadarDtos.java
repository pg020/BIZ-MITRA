package com.bizmitra.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class RadarDtos {

    private RadarDtos() {
    }

    public record ScanRequest(
            @NotNull @DecimalMin("-90") @DecimalMax("90") Double lat,
            @NotNull @DecimalMin("-180") @DecimalMax("180") Double lng,
            @NotBlank @Size(max = 80) String query,
            @NotNull @Min(200) @Max(5000) Integer radius,
            @Pattern(regexp = ProjectDtos.LANGUAGE_REGEX, message = "unsupported language") String language
    ) {
    }

    /** reviewsRead is how many reviews Google gave us, ratingCount how many ratings exist on Google. */
    public record Place(String name, String address, Double rating, Integer ratingCount, int reviewsRead,
                        int distanceMeters, String mapsUrl) {
    }

    /** reviews / places: how many different reviews and businesses the point rests on. */
    public record Finding(String point, int reviews, int places) {
    }

    public record ScanResponse(
            List<Place> places,
            int reviewsRead,
            boolean analysed,
            List<Finding> complaints,
            List<Finding> needs,
            List<Finding> improvements
    ) {
    }
}
